"""Run ranking's blind comparer role on real attitudes and scripted sessions (TECHNICAL 5)."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
import urllib.request
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
ATTITUDES_REPO = 'https://github.com/civic-tech-pioneer/attitudes.git'
MOCK_REPO = 'https://github.com/civic-tech-pioneer/agentic-harness.git'
# S627 r2: attitudes#237 merged; pin the provider on main.
ATTITUDES_COMMIT = 'ab2bb06af74dbe4f9d768e68ff45df0b1148554a'
MOCK_COMMIT = '1b0843a34f35e7d85a48fede5907d140e78e5060'  # agentic-harness#395: parallel role turns
SPACE = 's249-role-check'
IDENTITY = 'local/ranking'
KINDS = [f'{IDENTITY}#{kind}' for kind in ['subject.ranking', 'subject.item', 'subject.entry', 'subject.pair',
    'ranking.frame', 'ranking.include', 'ranking.prefer', 'ranking.worklist', 'ranking.pin']]
HTTP_TIMEOUT = 30


def command(*args, cwd=None):
    run = subprocess.run(args, cwd=cwd, text=True, capture_output=True, check=False)
    if run.returncode:
        raise RuntimeError(f'{args}:\n{run.stdout}\n{run.stderr}')
    return run.stdout


def clone_at(repo, commit, dest):
    dest.mkdir()
    command('git', 'init', '--quiet', str(dest))
    command('git', '-C', str(dest), 'remote', 'add', 'origin', repo)
    for attempt in range(3):
        try:
            command('git', '-C', str(dest), 'fetch', '--quiet', '--depth', '1', 'origin', commit)
            break
        except RuntimeError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)
    command('git', '-C', str(dest), 'checkout', '--quiet', '--detach', 'FETCH_HEAD')
    actual = command('git', '-C', str(dest), 'rev-parse', 'HEAD').strip()
    if actual != commit:
        raise RuntimeError(f'pinned checkout differs from requested commit: {actual} != {commit}')


def copy_mod(source, dest):
    shutil.copytree(source, dest, ignore=shutil.ignore_patterns('.git', '.tools', 'target', 'node_modules', '.watane-dev.json', 'logic.wasm'))


def page(preview, package, name, args, expect_error=False):
    port = preview['mcp']['url'].split(':')[2].split('/')[0]
    url = next(p['url'] for p in preview['pages'] if urlparse(p['url']).hostname.split('.')[0] == package)
    request = urllib.request.Request('http://localhost:' + port + '/call',
        json.dumps({'fn': name, 'args': args}).encode(),
        headers={'Host': urlparse(url).netloc, 'Origin': url.rstrip('/'), 'Content-Type': 'application/json'})
    result = json.load(urllib.request.urlopen(request, timeout=HTTP_TIMEOUT))['value']
    key = 'err' if expect_error else 'ok'
    if key not in result:
        raise AssertionError(f'{package}.{name}: {result}')
    return result[key]


def role_result(preview, args):
    port = preview['mcp']['url'].split(':')[2].split('/')[0]
    url = next(p['url'] for p in preview['pages'] if urlparse(p['url']).hostname.split('.')[0] == 'ranking')
    request = urllib.request.Request('http://localhost:' + port + '/call',
        json.dumps({'fn': 'api.role-turn', 'args': args}).encode(),
        headers={'Host': urlparse(url).netloc, 'Origin': url.rstrip('/'), 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(request, timeout=HTTP_TIMEOUT))['value']


def mcp(preview, name, args):
    request = urllib.request.Request(preview['mcp']['url'], json.dumps({
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': 'ranking-consumer_probe_' + name, 'arguments': args}
    }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                         'Content-Type': 'application/json'})
    result = json.load(urllib.request.urlopen(request, timeout=HTTP_TIMEOUT))
    assert 'error' not in result and not result['result'].get('isError'), result
    value = result['result']['content'][0]['text']
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return value


def main():
    with tempfile.TemporaryDirectory(prefix='s249-role-') as directory:
        tmp = Path(directory)
        preview = None
        clone_at(ATTITUDES_REPO, ATTITUDES_COMMIT, tmp / 'source-attitudes')
        clone_at(MOCK_REPO, MOCK_COMMIT, tmp / 'source-agent')
        copy_mod(ROOT, tmp / 'ranking')
        copy_mod(ROOT / 'tests/fixtures/consumer', tmp / 'consumer')
        copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {
            'ranking': str(tmp / 'ranking'), 'attitudes': str(tmp / 'attitudes')}}))
        try:
            # S534 / F-AGT-1: this host link must accept attitudes main's legacy and detailed role calls.
            preview = json.loads(command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            assert mcp(preview, 'self-read-refused', {}) is True  # S617 #158: mod caller cannot claim self before C1 reads
            lens = {'voices': [], 'basis': 'both', 'weights': []}
            # Declaration precedes the participant's C1 approval.
            page(preview, 'ranking', 'api.list', {'space': SPACE})
            page(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': IDENTITY,
                 'reads': KINDS, 'writes': KINDS})
            assert mcp(preview, 'declare-claims', {}) is True
            page(preview, 'attitudes', 'owner.approve', {'space': SPACE,
                 'identity': 'local/ranking-consumer', 'reads': [KINDS[3], KINDS[7]], 'writes': []})
            frame = {'title':'Films','criterion':'Which film is better made?','open':True,'top-k':1,
                'comparer-profiles':['careful','quick'],'judge-profiles':['craft'],'judge-voices':[],
                'muted-voices':[],'archived':False}
            before_open = mcp(preview, 'changed-count', {})
            ranking = page(preview, 'ranking', 'api.open-ranking', {'space': SPACE, 'frame': frame})
            assert mcp(preview, 'changed-count', {}) == before_open + 1  # S617 #148 P2.4: seeded seen suppresses the queued duplicate
            assert page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful', 'profile':'careful', 'lens':lens, 'pair':None},
                expect_error=True) == 'no-pair'
            a = page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,'title':'Arrival','body':'A linguist meets visitors','link':''})
            b = page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,'title':'Moonlight','body':'Three chapters of a life','link':''})
            # S544 AC1 / F-API-1 / F-WRK-1: worklist and order reads can overlap.
            with ThreadPoolExecutor(max_workers=4) as pool:
                reads = [pool.submit(page, preview, 'ranking', 'api.next-pairs',
                    {'ranking':ranking, 'lens':lens, 'taker':f'reader-{i}', 'count':1})
                    for i in range(2)]
                ordered = pool.submit(page, preview, 'ranking', 'api.order',
                    {'ranking': ranking, 'lens': lens})
                standing = pool.submit(page, preview, 'ranking', 'api.standings',
                    {'ranking': ranking, 'lens': lens, 'k': 1})
                first, second = [future.result(timeout=20) for future in reads]
                assert ordered.result(timeout=20) == []
                assert len(standing.result(timeout=20)) == 2
            assert first == second and len(first) == 1, (first, second)
            pair = page(preview, 'ranking', 'api.next-pairs', {'ranking':ranking,'lens':lens,
                'taker':'agent:local/ranking/comparer-careful/careful','count':1})[0]
            # S635 / F-WRK-2 / F-API-1: the additive call excludes either endpoint.
            assert page(preview, 'ranking', 'api.next-pairs-excluding', {'ranking': ranking,
                'lens': lens, 'taker': 'reader-0', 'count': 200, 'exclude': [a]}) == []
            assert len(page(preview, 'ranking', 'api.next-pairs-excluding', {'ranking': ranking,
                'lens': lens, 'taker': 'reader-0', 'count': 200, 'exclude': []})) == 1
            # S635 / F-API-1: one checked read returns every included entry, even empty ones.
            entry_rows = page(preview, 'ranking', 'api.entry-inspections', {'ranking': ranking, 'lens': lens})
            assert {row['entry'] for row in entry_rows} == {a, b}, entry_rows
            assert pair['id'] == first[0]['id']  # repeated reads keep the same pair id.
            assert page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-absent', 'profile':'absent', 'lens':lens, 'pair':pair['id']},
                expect_error=True) == 'role-not-in-frame'
            assert page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful', 'profile':'careful', 'lens':lens, 'pair':'pair:foreign'},
                expect_error=True) == 'no-pair'
            other = page(preview, 'ranking', 'api.open-ranking', {'space': SPACE,
                'frame': {**frame, 'title': 'Other films'}})
            page(preview, 'ranking', 'api.create-entry', {'ranking': other, 'title': 'First', 'body': '', 'link': ''})
            page(preview, 'ranking', 'api.create-entry', {'ranking': other, 'title': 'Second', 'body': '', 'link': ''})
            foreign_pair = page(preview, 'ranking', 'api.next-pairs', {'ranking': other, 'lens': lens,
                'taker': 'self', 'count': 1})[0]['id']
            assert page(preview, 'ranking', 'api.role-turn', {'ranking': ranking,
                'role': 'comparer-careful', 'profile': 'careful', 'lens': lens, 'pair': foreign_pair},
                expect_error=True) == 'no-pair'  # F-AGT-1: a real foreign pair cannot be turned here.
            assert mcp(preview, 'turn', {'ranking': ranking, 'role': 'comparer-absent',
                'profile': 'absent', 'pair': pair['id']}) == 'err:role-not-in-frame'  # F-API-1
            subject = page(preview, 'attitudes', 'api.get', {'id':pair['id']})
            refs = [page(preview, 'attitudes', 'api.get', {'id':ref}) for ref in subject['refs']]
            assert refs[1]['id'] == a and refs[2]['id'] == b, refs
            ask = json.dumps({'type':subject['kind'],'title':subject['title'],'body':subject['body'],
                'refs':[{'type':ref['kind'],'title':ref['title']} for ref in refs]}, sort_keys=True, separators=(',', ':'))
            # F-AGT-1: checked by the assertion below.
            assert frame['criterion'] in subject['body'] and 'Arrival' in subject['body'] and 'Moonlight' in subject['body']
            assert 'strength' not in ask and 'score' not in ask and 'preference' not in ask
            input_value = ask
            page(preview, 'agent', 'script.install', {'profile':'careful','subject':input_value,
                 'answer':json.dumps([{'type':'text','text':'[97]'}], separators=(',', ':')), 'failed':False})
            for profile, answer in [('quick','[98]'), ('craft','[101,113,117,97,108]')]:
                page(preview, 'agent', 'script.install', {'profile':profile,'subject':input_value,
                     'answer':json.dumps([{'type':'text','text':answer}], separators=(',', ':')), 'failed':False})
            page(preview, 'agent', 'script.allow', {'client': 'local/attitudes', 'profile': 'careful'})
            page(preview, 'agent', 'script.allow', {'client': 'local/attitudes', 'profile': 'quick'})
            page(preview, 'agent', 'script.allow', {'client': 'local/attitudes', 'profile': 'craft'})
            for name in ['comparer-careful','comparer-quick','judge-craft']:
                page(preview, 'attitudes', 'owner.enable-role', {'space':SPACE,'identity':IDENTITY,
                     'name':name,'enabled':True})
            # S544 AC1 / F-AGT-1: the consumer drops its pending imported turn;
            # closing a page HTTP connection alone does not cancel that import.
            page(preview, 'agent', 'script.hold', {'profile':'careful', 'subject':input_value})
            try:
                result = mcp(preview, 'turn-dropped', {'space':SPACE, 'ranking':ranking,
                    'role':'comparer-careful', 'profile':'careful', 'pair':pair['id']})
                assert result == 'dropped', f'turn-dropped claim precondition failed: {result}'
                assert all(claim['item'] != pair['id'] for claim in
                    page(preview, 'attitudes', 'api.claims', {'space':SPACE}))  # F-AGT-1
            finally:
                page(preview, 'agent', 'script.release', {'profile':'careful', 'subject':input_value})
            # Keep checking after release: a cancelled turn must never finish late.
            for _ in range(10):
                assert page(preview, 'attitudes', 'api.current', {'space': SPACE,
                    'kinds': [KINDS[6]], 'subjects': [pair['id']]}) == []  # F-AGT-1
                time.sleep(0.1)
            # S534 AC1 / F-AGT-1: a second turn on an in-flight role claim keeps C1's name.
            page(preview, 'agent', 'script.hold', {'profile':'careful', 'subject':input_value})
            turn_args = {'ranking':ranking, 'role':'comparer-careful', 'profile':'careful',
                         'lens':lens, 'pair':pair['id']}
            with ThreadPoolExecutor(max_workers=1) as pool:
                held_turn = pool.submit(page, preview, 'ranking', 'api.role-turn', turn_args)
                try:
                    for _ in range(100):
                        claims = page(preview, 'attitudes', 'api.claims', {'space':SPACE})
                        if any(claim['item'] == pair['id'] for claim in claims):
                            break
                        time.sleep(0.05)
                    assert any(claim['item'] == pair['id'] for claim in claims), claims
                    assert page(preview, 'ranking', 'api.role-turn', turn_args,
                                expect_error=True) == 'claim-held'  # F-AGT-1
                    assert mcp(preview, 'turn', {'ranking':ranking, 'role':'comparer-careful',
                           'profile':'careful', 'pair':pair['id']}) == 'err:claim-held'  # F-API-1
                    assert len([claim for claim in page(preview, 'attitudes', 'api.claims',
                           {'space':SPACE}) if claim['item'] == pair['id']]) == 1
                finally:
                    page(preview, 'agent', 'script.release', {'profile':'careful', 'subject':input_value})
                assert held_turn.result(timeout=20)  # the first turn still completes.
            attitude_id = page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,'role':'comparer-careful',
                'profile':'careful','lens':lens, 'pair':pair['id']})
            assert attitude_id, attitude_id  # AF2: one awaited role call returns the stated attitude
            consumer_attitude = mcp(preview, 'turn', {'ranking': ranking, 'role': 'comparer-careful',
                'profile': 'careful', 'pair': pair['id']})
            assert consumer_attitude and not consumer_attitude.startswith('err:'), consumer_attitude  # F-API-1
            stated = page(preview, 'attitudes', 'api.current', {'space': SPACE, 'kinds': [KINDS[6]],
                'subjects': [pair['id']]})
            assert [(row['id'], row['voice'], row['value']) for row in stated] == [(consumer_attitude,
                'agent:local/ranking/comparer-careful/careful', [97])], stated  # F-API-1
            for name, profile in [('comparer-quick','quick'), ('judge-craft','craft')]:
                page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,'role':name,
                     'profile':profile,'lens':lens, 'pair':None})
            current = page(preview, 'attitudes', 'api.current', {'space':SPACE,'kinds':[KINDS[6]],'subjects':[pair['id']]})
            assert len(current) == 3, current
            assert {row['voice'] for row in current} == {
                'agent:local/ranking/comparer-careful/careful',
                'agent:local/ranking/comparer-quick/quick',
                'agent:local/ranking/judge-craft/craft'}, current
            assert sorted(row['basis'] for row in current) == ['assessment','opinion','opinion'], current
            assert sorted(row['value'] for row in current) == [[97],[98],[101,113,117,97,108]], current
            ordered = page(preview, 'ranking', 'api.order', {'ranking':ranking,'lens':lens})
            assert len(ordered) == 2, ordered
            pf_lens = {'voices': ['people-first'], 'basis': 'both', 'weights': []}
            # F-PF-1: the person's confirmed drag beats the agents' two-entry order.
            winner, dragged = ordered[0]['subject'], ordered[1]['subject']
            relation_id = page(preview, 'ranking', 'api.prefer', {'ranking': ranking,
                'a': dragged, 'b': winner, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
            relation_subject = next(row['subject'] for row in page(preview, 'attitudes',
                'api.drafts', {'space': SPACE}) if row['id'] == relation_id)
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': relation_id, 'action': 'confirm', 'value': None}]})
            pf_after_drag = page(preview, 'ranking', 'api.order', {'ranking': ranking, 'lens': pf_lens})
            assert pf_after_drag[0]['subject'] == dragged, (ordered, pf_after_drag,
                page(preview, 'attitudes', 'api.current', {'space': SPACE,
                    'kinds': [KINDS[6]], 'subjects': [relation_subject]}))
            assert page(preview, 'ranking', 'api.order', {'ranking': ranking,
                'lens': {'voices': ['agents'], 'basis': 'both', 'weights': []}})[0]['subject'] == winner
            # F-PF-2: a retracted relation ceases to constrain the order.
            page(preview, 'attitudes', 'api.retract', {'space': SPACE,
                'subject': relation_subject, 'kind': KINDS[6], 'voice': 'self'})
            assert [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking': ranking, 'lens': pf_lens})] == [row['subject'] for row in ordered]
            pin_id = page(preview, 'ranking', 'api.pin', {'ranking': ranking, 'subject': b,
                'pinned': True, 'mode': 'draft'})
            pin_entry = next(row['subject'] for row in page(preview, 'ranking',
                'api.pending-drafts', {'ranking': ranking}) if row['id'] == pin_id)
            assert [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking': ranking, 'lens': pf_lens})] == [row['subject'] for row in ordered]
            mark_before_pin = page(preview, 'ranking', 'api.order-version', {'ranking':ranking})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': pin_id, 'action': 'confirm', 'value': None}]})
            assert page(preview, 'ranking', 'api.order-version', {'ranking':ranking}) != mark_before_pin
            # F-APP-K4: the confirmed pin is visible through C3 inspection.
            stated_pin = page(preview, 'attitudes', 'api.current', {'space': SPACE,
                'kinds': [KINDS[-1]], 'subjects': [pin_entry]})
            assert stated_pin and stated_pin[0]['state'] == 'stated', stated_pin
            for target in ('self', b, pin_entry):
                for inspect_lens in (lens, pf_lens):
                    inspected = page(preview, 'ranking', 'api.inspect', {'ranking': ranking,
                        'target': target, 'lens': inspect_lens})
                    assert any(row['id'] == stated_pin[0]['id'] and row['author'] == 'self'
                        and row['voice'] == 'self' and row['state'] == 'stated'
                        for row in inspected), (target, inspect_lens, inspected)
            grouped = page(preview, 'ranking', 'api.entry-inspections', {'ranking': ranking, 'lens': lens})
            pin_group = next(group['rows'] for group in grouped if group['entry'] == b)
            inspected_b = page(preview, 'ranking', 'api.inspect', {'ranking': ranking,
                'target': b, 'lens': lens})
            assert {row['id'] for row in pin_group} == {row['id'] for row in inspected_b
                if row['subject'] == pin_entry}, (pin_group, inspected_b)  # F-API-1
            # F-PF-2: a person's confirmed pin leads, while comparers continue to write.
            assert page(preview, 'ranking', 'api.top', {'ranking': ranking, 'lens': pf_lens,
                'k': 1})[0]['subject'] == b
            page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful', 'profile':'careful', 'lens':lens, 'pair':pair['id']})
            assert page(preview, 'ranking', 'api.order', {'ranking': ranking, 'lens': pf_lens})[0]['subject'] == b
            assert page(preview, 'ranking', 'api.standings', {'ranking':ranking, 'lens':pf_lens,
                'k':1})[0]['certainty'] == 'sure'
            later = page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,
                'title':'Later film','body':'','link':''})
            assert later != b and page(preview, 'ranking', 'api.standings', {'ranking':ranking,
                'lens':pf_lens, 'k':1})[0]['subject'] == b
            pf_with_later = [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking':ranking, 'lens':pf_lens})]
            assert pf_with_later[0] == b and pf_with_later[-1] == later
            # F-PF-2: a person's relation orders two pinned entries among themselves.
            second_pin = page(preview, 'ranking', 'api.pin', {'ranking': ranking,
                'subject': later, 'pinned': True, 'mode': 'draft'})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': second_pin, 'action': 'confirm', 'value': None}]})
            among_pins = page(preview, 'ranking', 'api.prefer', {'ranking': ranking,
                'a': later, 'b': b, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
            among_subject = next(row['subject'] for row in page(preview, 'attitudes',
                'api.drafts', {'space': SPACE}) if row['id'] == among_pins)
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': among_pins, 'action': 'confirm', 'value': None}]})
            assert [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking': ranking, 'lens': pf_lens})][:2] == [later, b]
            second_unpin = page(preview, 'ranking', 'api.pin', {'ranking': ranking,
                'subject': later, 'pinned': False, 'mode': 'draft'})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': second_unpin, 'action': 'confirm', 'value': None}]})
            page(preview, 'attitudes', 'api.retract', {'space': SPACE,
                'subject': among_subject, 'kind': KINDS[6], 'voice': 'self'})
            unpin_id = page(preview, 'ranking', 'api.pin', {'ranking': ranking, 'subject': b,
                'pinned': False, 'mode': 'draft'})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': unpin_id, 'action': 'confirm', 'value': None}]})
            assert [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking':ranking, 'lens':pf_lens})][:-1] == [row['subject'] for row in page(
                preview, 'ranking', 'api.order', {'ranking':ranking, 'lens':lens})]
            repin_id = page(preview, 'ranking', 'api.pin', {'ranking': ranking, 'subject': b,
                'pinned': True, 'mode': 'draft'})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': repin_id, 'action': 'confirm', 'value': None}]})
            page(preview, 'attitudes', 'api.retract', {'space':SPACE, 'subject':pin_entry,
                'kind':KINDS[8], 'voice':'self'})
            assert [row['subject'] for row in page(preview, 'ranking', 'api.order',
                {'ranking':ranking, 'lens':pf_lens})][:-1] == [row['subject'] for row in page(
                preview, 'ranking', 'api.order', {'ranking':ranking, 'lens':lens})]
            # F-PF-3: the same current relations give the same order in either arrival sequence.
            def arrival_board(reverse):
                board = page(preview, 'ranking', 'api.open-ranking', {'space': SPACE,
                    'frame': {**frame, 'title': f'Arrival order {reverse}'}})
                entries = [page(preview, 'ranking', 'api.create-entry', {'ranking': board,
                    'title': f'Entry {i}', 'body': '', 'link': ''}) for i in range(3)]
                relations = [(0, 1), (1, 2), (2, 0)]
                if reverse:
                    relations.reverse()
                for higher, lower in relations:
                    draft = page(preview, 'ranking', 'api.prefer', {'ranking': board,
                        'a': entries[higher], 'b': entries[lower], 'choice': 'a',
                        'basis': 'opinion', 'mode': 'draft'})
                    page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                        'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})
                return [(entries.index(row['subject']), row['split']) for row in page(preview,
                    'ranking', 'api.standings', {'ranking': board, 'lens': pf_lens, 'k': 3})]
            assert arrival_board(False) == arrival_board(True)
            # F-PF-4: a strong agent disagreement offers the person's current relation
            # to self within the count cap, without offering it to a comparer.
            extra_profiles = [f'review-{i}' for i in range(12)]
            page(preview, 'ranking', 'api.set-frame', {'ranking': ranking,
                'frame': {**frame, 'comparer-profiles': frame['comparer-profiles'] + extra_profiles}})
            for profile in extra_profiles:
                page(preview, 'agent', 'script.install', {'profile': profile, 'subject': input_value,
                    'answer': json.dumps([{'type': 'text', 'text': '[97]'}], separators=(',', ':')),
                    'failed': False})
                page(preview, 'agent', 'script.allow', {'client': 'local/attitudes', 'profile': profile})
                page(preview, 'attitudes', 'owner.enable-role', {'space': SPACE, 'identity': IDENTITY,
                    'name': f'comparer-{profile}', 'enabled': True})
                page(preview, 'ranking', 'api.role-turn', {'ranking': ranking,
                    'role': f'comparer-{profile}', 'profile': profile, 'lens': lens, 'pair': pair['id']})
            review_relation = page(preview, 'ranking', 'api.prefer', {'ranking': ranking,
                'a': b, 'b': a, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
            page(preview, 'attitudes', 'owner.confirm', {'space': SPACE,
                'decisions': [{'id': review_relation, 'action': 'confirm', 'value': None}]})
            reviews = page(preview, 'ranking', 'api.next-pairs', {'ranking': ranking,
                'lens': pf_lens, 'taker': 'self', 'count': 1})
            assert len(reviews) == 1 and reviews[0]['need'] == 'review' and reviews[0]['reason'] == 'relation', reviews
            comparer_rows = page(preview, 'ranking', 'api.next-pairs', {'ranking': ranking,
                'lens': pf_lens, 'taker': 'agent:local/ranking/comparer-careful/careful', 'count': 1})
            assert all(row['need'] != 'review' for row in comparer_rows), comparer_rows
            page(preview, 'attitudes', 'api.retract', {'space': SPACE,
                'subject': relation_subject, 'kind': KINDS[6], 'voice': 'self'})
            external = page(preview, 'attitudes', 'api.subject', {'space':SPACE,'kind':KINDS[1],
                'title':'External note','body':'A subject from another mod','refs':[]})
            assert mcp(preview, 'add-subject', {'ranking': ranking, 'subject': external}) is True
            assert any(row['subject'] == external for row in page(preview, 'ranking', 'api.entries', {'ranking': ranking}))
            outside_kind = 'local/other#subject.note'
            outside = page(preview, 'attitudes', 'api.subject', {'space': SPACE,
                'kind': outside_kind, 'title': 'Outside note', 'body': '', 'refs': []})
            assert page(preview, 'ranking', 'api.add', {'ranking': ranking,
                'subjects': [outside]}, expect_error=True) == 'not_granted'
            page(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': IDENTITY,
                'reads': KINDS + [outside_kind], 'writes': KINDS})
            page(preview, 'ranking', 'api.add', {'ranking': ranking, 'subjects': [outside]})
            assert any(row['subject'] == outside for row in
                page(preview, 'ranking', 'api.entries', {'ranking': ranking}))  # F-RNK-3
            decline_pair = page(preview, 'ranking', 'api.next-pairs', {'ranking': ranking, 'lens': lens,
                'taker':'agent:local/ranking/comparer-careful/careful','count':1})[0]
            decline_subject = page(preview, 'attitudes', 'api.get', {'id':decline_pair['id']})
            decline_refs = [page(preview, 'attitudes', 'api.get', {'id':ref}) for ref in decline_subject['refs']]
            decline_ask = json.dumps({'type':decline_subject['kind'],'title':decline_subject['title'],
                'body':decline_subject['body'], 'refs':[{'type':ref['kind'],'title':ref['title']} for ref in decline_refs]},
                sort_keys=True, separators=(',', ':'))
            page(preview, 'agent', 'script.install', {'profile':'careful',
                 'subject':decline_ask,
                 'answer':json.dumps([{'type':'text','text':'[97]'}], separators=(',', ':')), 'failed':True})
            before_decline = page(preview, 'attitudes', 'api.current', {'space':SPACE,'kinds':[KINDS[6]],
                'subjects':[decline_pair['id']]})
            drafts_before = page(preview, 'attitudes', 'api.drafts', {'space':SPACE})
            error = page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,'role':'comparer-careful',
                'profile':'careful','lens':lens, 'pair':decline_pair['id']}, expect_error=True)
            assert error == 'failed', error  # AF2: C1's failure is passed through unchanged
            after_decline = page(preview, 'attitudes', 'api.current', {'space':SPACE,'kinds':[KINDS[6]],
                'subjects':[decline_pair['id']]})
            # F-AGT-3: checked by the assertion below.
            assert before_decline == after_decline, (before_decline, after_decline)
            drafts_after = page(preview, 'attitudes', 'api.drafts', {'space':SPACE})
            assert drafts_before == drafts_after, (drafts_before, drafts_after)
            page(preview, 'agent', 'script.outage', {'profile':'careful', 'subject':decline_ask})
            outage = page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful','profile':'careful','lens':lens,
                'pair':decline_pair['id']}, expect_error=True)
            assert outage == 'unavailable', outage  # AF2: outage stays distinct
            page(preview, 'attitudes', 'owner.enable-role', {'space':SPACE,'identity':IDENTITY,
                'name':'comparer-careful','enabled':False})
            refused = page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful','profile':'careful','lens':lens,
                'pair':decline_pair['id']}, expect_error=True)
            assert refused == 'refused', refused  # AF2: a refused turn stays distinct
            page(preview, 'attitudes', 'owner.enable-role', {'space':SPACE,'identity':IDENTITY,
                 'name':'comparer-careful','enabled':True})
            page(preview, 'agent', 'script.install', {'profile':'careful','subject':decline_ask,
                 'answer':json.dumps([{'type':'text','text':'[97]'}], separators=(',', ':')), 'failed':False})
            # S540 / F-AGT-1: attitudes main deletes a completed C5 session.
            # Sequential turns must keep working past the 64-session live cap;
            # the C3 mapping of a held cap remains checked in Rust beside the adapter.
            for attempt in range(70):
                response = role_result(preview, {'ranking':ranking,'role':'comparer-careful',
                    'profile':'careful','lens':lens,'pair':decline_pair['id']})
                assert 'ok' in response, (attempt, response)  # F-AGT-1
            print('ranking role e2e: blind ask, two comparers, judge, decline, voices and order passed')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
