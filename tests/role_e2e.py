"""Run ranking's blind comparer role on real attitudes and scripted sessions (TECHNICAL 5)."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
ATTITUDES_REPO = 'https://github.com/civic-tech-pioneer/attitudes.git'
MOCK_REPO = 'https://github.com/civic-tech-pioneer/agentic-harness.git'
SPACE = 's249-role-check'
IDENTITY = 'local/ranking'
KINDS = [f'{IDENTITY}#{kind}' for kind in ['subject.ranking', 'subject.item', 'subject.entry', 'subject.pair',
    'ranking.frame', 'ranking.include', 'ranking.prefer', 'ranking.worklist']]


def command(*args, cwd=None):
    run = subprocess.run(args, cwd=cwd, text=True, capture_output=True, check=False)
    if run.returncode:
        raise RuntimeError(f'{args}:\n{run.stdout}\n{run.stderr}')
    return run.stdout


def copy_mod(source, dest):
    shutil.copytree(source, dest, ignore=shutil.ignore_patterns('.git', 'target', 'node_modules', '.watane-dev.json', 'logic.wasm'))


def page(preview, package, name, args, expect_error=False):
    port = preview['mcp']['url'].split(':')[2].split('/')[0]
    url = next(p['url'] for p in preview['pages'] if urlparse(p['url']).hostname.split('.')[0] == package)
    request = urllib.request.Request('http://localhost:' + port + '/call',
        json.dumps({'fn': name, 'args': args}).encode(),
        headers={'Host': urlparse(url).netloc, 'Origin': url.rstrip('/'), 'Content-Type': 'application/json'})
    result = json.load(urllib.request.urlopen(request))['value']
    return result['err' if expect_error else 'ok']


def mcp(preview, name, args):
    request = urllib.request.Request(preview['mcp']['url'], json.dumps({
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': 'ranking-consumer_probe_' + name, 'arguments': args}
    }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                         'Content-Type': 'application/json'})
    result = json.load(urllib.request.urlopen(request))
    assert 'error' not in result and not result['result'].get('isError'), result
    return json.loads(result['result']['content'][0]['text'])


def main():
    with tempfile.TemporaryDirectory(prefix='s249-role-') as directory:
        tmp = Path(directory)
        preview = None
        command('git', 'clone', '--quiet', '--depth', '1', '--branch', os.environ.get('ATTITUDES_REF', 'main'), ATTITUDES_REPO, str(tmp / 'source-attitudes'))
        if 'pub fn ask(' not in (tmp / 'source-attitudes/logic/src/roles.rs').read_text():
            raise SystemExit('S250 is not merged: run this check after attitudes main includes the blind ask')
        command('git', 'clone', '--quiet', '--depth', '1', MOCK_REPO, str(tmp / 'source-agent'))
        copy_mod(ROOT, tmp / 'ranking')
        copy_mod(ROOT / 'tests/fixtures/consumer', tmp / 'consumer')
        copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        try:
            preview = json.loads(command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            lens = {'voices': [], 'basis': 'both', 'weights': []}
            # Declaration precedes the participant's C1 approval.
            page(preview, 'ranking', 'api.list', {'space': SPACE})
            page(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': IDENTITY,
                 'reads': KINDS, 'writes': KINDS})
            frame = {'title':'Films','criterion':'Which film is better made?','open':True,'top-k':1,
                'comparer-profiles':['careful','quick'],'judge-profiles':['craft'],'judge-voices':[],
                'muted-voices':[],'archived':False}
            ranking = page(preview, 'ranking', 'api.open-ranking', {'space': SPACE, 'frame': frame})
            a = page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,'title':'Arrival','body':'A linguist meets visitors','link':''})
            b = page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,'title':'Moonlight','body':'Three chapters of a life','link':''})
            pair = page(preview, 'ranking', 'api.next-pairs', {'ranking':ranking,'lens':lens,
                'taker':'agent:local/ranking/comparer-careful/careful','count':1})[0]
            subject = page(preview, 'attitudes', 'api.get', {'id':pair['id']})
            refs = [page(preview, 'attitudes', 'api.get', {'id':ref}) for ref in subject['refs']]
            assert refs[1]['id'] == a and refs[2]['id'] == b, refs
            ask = json.dumps({'type':subject['kind'],'title':subject['title'],'body':subject['body'],
                'refs':[{'type':ref['kind'],'title':ref['title']} for ref in refs]}, sort_keys=True, separators=(',', ':'))
            assert frame['criterion'] in subject['body'] and 'Arrival' in subject['body'] and 'Moonlight' in subject['body']
            assert 'strength' not in ask and 'score' not in ask and 'preference' not in ask
            input_value = json.dumps([{'type':'text','text':ask}], sort_keys=True, separators=(',', ':'))
            page(preview, 'agent', 'script.install', {'profile':'careful','subject':input_value,
                 'answer':json.dumps([{'type':'text','text':'[97]'}], separators=(',', ':')), 'failed':False})
            for profile, answer in [('quick','[98]'), ('craft','[101,113,117,97,108]')]:
                page(preview, 'agent', 'script.install', {'profile':profile,'subject':input_value,
                     'answer':json.dumps([{'type':'text','text':answer}], separators=(',', ':')), 'failed':False})
            for name in ['comparer-careful','comparer-quick','judge-craft']:
                page(preview, 'attitudes', 'owner.enable-role', {'space':SPACE,'identity':IDENTITY,
                     'name':name,'enabled':True})
            session = page(preview, 'ranking', 'api.run-role', {'ranking':ranking,'role':'comparer-careful',
                'profile':'careful','lens':lens})
            assert session, session
            attitude_id = page(preview, 'ranking', 'api.complete-role', {'ranking':ranking,
                'role':'comparer-careful','pair':pair['id']})
            assert attitude_id, attitude_id
            for name, profile in [('comparer-quick','quick'), ('judge-craft','craft')]:
                page(preview, 'ranking', 'api.run-role', {'ranking':ranking,'role':name,
                     'profile':profile,'lens':lens})
                page(preview, 'ranking', 'api.complete-role', {'ranking':ranking,'role':name,'pair':pair['id']})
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
            external = page(preview, 'attitudes', 'api.subject', {'space':SPACE,'kind':KINDS[1],
                'title':'External note','body':'A subject from another mod','refs':[]})
            assert mcp(preview, 'add-subject', {'ranking': ranking, 'subject': external}) is True
            assert any(row['subject'] == external for row in page(preview, 'ranking', 'api.entries', {'ranking': ranking}))
            print('ranking role e2e: blind ask, two comparers, judge, voices and order passed')
        finally:
            if preview:
                command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
