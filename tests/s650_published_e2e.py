"""S650 signed-release proof for installed names (TECHNICAL sections 6, 9, 10; F-API-1)."""

import argparse
import json
import os
from pathlib import Path
import select
import shutil
import signal
import subprocess
import tempfile
import urllib.request
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]
RUNNER_COMMIT = '39f90c00e7b617b8e82a5cffb31bd27313aa712d'
LENS = {'voices': [], 'basis': 'both', 'weights': []}
SUFFIXES = ('subject.ranking', 'subject.item', 'subject.entry', 'subject.pair',
            'ranking.frame', 'ranking.include', 'ranking.prefer', 'ranking.worklist',
            'ranking.tier', 'ranking.prior', 'ranking.pin')


def start(binary, mode, folders, *, home=None):
    options = ['--identity', mode]
    if mode == 'per-mod':
        options.append('--pick-providers')
    if home is not None:
        options.extend(['--home', str(home)])
    process = subprocess.Popen([str(binary), *options, *map(str, folders)],
                               cwd=binary.parents[3], text=True, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE)
    ready, _, _ = select.select([process.stdout], [], [], 120)
    line = process.stdout.readline() if ready else ''
    if not line:
        process.kill()
        _, stderr = process.communicate()
        raise RuntimeError(f'{mode} runner did not serve folders {folders}: {stderr}')
    return process, json.loads(line)


def stop(process):
    process.send_signal(signal.SIGTERM)
    try:
        _, stderr = process.communicate(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()
        _, stderr = process.communicate()
        raise RuntimeError(f'runner did not stop: {stderr}')
    assert process.returncode == 0, (process.returncode, stderr)


def call(ready, mod, name, args):
    port = ready['port']
    origin = mod['url'].rstrip('/')
    request = urllib.request.Request(
        f'http://127.0.0.1:{port}/call', json.dumps({'fn': name, 'args': args}).encode(),
        headers={'Host': urlparse(mod['url']).netloc, 'Origin': origin,
                 'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)['value']


def ok(ready, mod, name, args):
    result = call(ready, mod, name, args)
    assert 'ok' in result, (mod['identity'], name, result)
    return result['ok']


def current(ready, attitudes, space, kind):
    return ok(ready, attitudes, 'api.current',
              {'space': space, 'kinds': [kind], 'subjects': None})


def script_pair(ready, attitudes, agent, pair, answer):
    subject = ok(ready, attitudes, 'api.get', {'id': pair['id']})
    refs = [ok(ready, attitudes, 'api.get', {'id': ref}) for ref in subject['refs']]
    ask = json.dumps({'type': subject['kind'], 'title': subject['title'],
                      'body': subject['body'], 'refs': [
                          {'type': ref['kind'], 'title': ref['title']} for ref in refs]},
                     sort_keys=True, separators=(',', ':'))
    ok(ready, agent, 'script.install',
       {'profile': 'careful', 'subject': ask,
        'answer': json.dumps([{'type': 'text', 'text': answer}], separators=(',', ':')),
        'failed': False})


def check_mode(binary, mode, folders):
    process, ready = start(binary, mode, folders)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        assert set(mods) == {'agent', 'attitudes', 'ranking', 'ranking-governor',
                             'ranking-consumer'}, mods
        publishers = [mod['identity'].split('/')[0] for mod in ready['mods']]
        assert all((publisher == 'local') == (mode == 'local') for publisher in publishers), mods
        assert len(set(publishers)) == (len(mods) if mode == 'per-mod' else 1), mods
        ranking_mod, attitudes, agent, consumer = (mods[name] for name in
            ('ranking', 'attitudes', 'agent', 'ranking-consumer'))
        owner = ranking_mod['identity']
        assert owner.endswith('/ranking')
        kinds = [f'{owner}#{suffix}' for suffix in SUFFIXES]
        prefer_kind, prior_kind = f'{owner}#ranking.prefer', f'{owner}#ranking.prior'
        space = f's650-published-{mode}'

        # A person's page declares, approves and opens the board using the installed owner.
        assert ok(ready, ranking_mod, 'api.list', {'space': space}) == []
        ok(ready, attitudes, 'owner.approve',
           {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        frame = {'title': 'S650 published board', 'criterion': 'More useful now',
                 'open': True, 'top-k': 2, 'comparer-profiles': ['careful'],
                 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [],
                 'archived': False}
        board = ok(ready, ranking_mod, 'api.open-ranking', {'space': space, 'frame': frame})
        assert board.startswith(f'{owner}#subject.ranking:'), board
        ok(ready, ranking_mod, 'api.choose-prior', {'ranking': board, 'prior': 'stated'})
        a = ok(ready, ranking_mod, 'api.create-entry',
               {'ranking': board, 'title': 'Safer crossings', 'body': '', 'link': ''})
        b = ok(ready, ranking_mod, 'api.create-entry',
               {'ranking': board, 'title': 'Shaded stops', 'body': '', 'link': ''})
        assert a.startswith(f'{owner}#subject.item:') and b.startswith(f'{owner}#subject.item:')
        voice = ok(ready, ranking_mod, 'api.role-voice',
                   {'ranking': board, 'role': 'comparer-careful', 'profile': 'careful'})
        assert voice == f'agent:{owner}/comparer-careful/careful', voice
        assert call(ready, ranking_mod, 'api.role-voice',
                    {'ranking': board, 'role': 'comparer-fast', 'profile': 'fast'}) == {
                        'err': 'role_not_in_frame'}
        pair = ok(ready, ranking_mod, 'api.next-pairs',
                  {'ranking': board, 'lens': LENS, 'taker': voice, 'count': 1})[0]
        assert pair['id'].startswith(f'{owner}#subject.pair:'), pair

        # The person's comparison orders the board immediately.
        person = ok(ready, ranking_mod, 'api.prefer-as',
                    {'ranking': board, 'a': a, 'b': b, 'choice': 'a',
                     'basis': 'opinion', 'voice': 'self'})
        assert any(row['id'] == person and row['voice'] == 'self' for row in
                   current(ready, attitudes, space, prefer_kind))
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': LENS})[0]['subject'] == a

        # The agent mock answers the exact C1 pair requested with Ranking's read voice.
        script_pair(ready, attitudes, agent, pair, '[97]')
        ok(ready, agent, 'script.allow',
           {'client': attitudes['identity'], 'profile': 'careful'})
        ok(ready, attitudes, 'owner.enable-role',
           {'space': space, 'identity': owner, 'name': 'comparer-careful', 'enabled': True})
        turned = ok(ready, ranking_mod, 'api.role-turn',
                    {'ranking': board, 'role': 'comparer-careful', 'profile': 'careful',
                     'lens': LENS, 'pair': pair['id']})
        assert any(row['id'] == turned and row['voice'] == voice and
                   row['subject'] == pair['id'] for row in
                   current(ready, attitudes, space, prefer_kind))
        assert ok(ready, ranking_mod, 'api.next-pairs',
                  {'ranking': board, 'lens': LENS, 'taker': voice, 'count': 1}) == []
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': LENS})[0]['subject'] == a

        # A different mod states and retracts a prior and a preference in its own agent voice.
        agent_voice = f'agent:{owner}/for:{consumer["identity"]}'
        agent_lens = {'voices': [agent_voice], 'basis': 'both', 'weights': []}
        def direct(kind, x, y, value):
            result = call(ready, consumer, 'probe.direct',
                          {'ranking': board, 'kind': kind, 'a': x, 'b': y,
                           'value': value, 'voice': 'agent'})
            assert not result.startswith('err:'), result
            return result
        def retract(kind, x, y=None):
            assert call(ready, consumer, 'probe.retract-direct',
                        {'ranking': board, 'kind': kind, 'a': x, 'b': y,
                         'voice': 'agent'}) == 'ok'
        prior = direct('prior', b, 'strong', '900')
        assert any(row['id'] == prior and row['voice'] == agent_voice for row in
                   current(ready, attitudes, space, prior_kind))
        after_prior = ok(ready, ranking_mod, 'api.order',
                         {'ranking': board, 'lens': agent_lens})
        assert after_prior and after_prior[0]['subject'] == b, after_prior
        preference = direct('prefer', a, b, 'b')
        assert any(row['id'] == preference and row['voice'] == agent_voice for row in
                   current(ready, attitudes, space, prefer_kind))
        after_preference = ok(ready, ranking_mod, 'api.order',
                              {'ranking': board, 'lens': agent_lens})
        assert after_preference[0]['subject'] == b, after_preference
        retract('prefer', a, b)
        assert all(row['id'] != preference for row in current(ready, attitudes, space, prefer_kind))
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': agent_lens})[0]['subject'] == b
        retract('prior', b)
        assert all(row['id'] != prior for row in current(ready, attitudes, space, prior_kind))
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': agent_lens}) == []
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': LENS})[0]['subject'] == a

        # S647 F-AGT-8: the consumer's set uses ranking's installed kinds and
        # voice, and names the consumer even when it has a separate publisher.
        def bulk(priors, preferences):
            return call(ready, consumer, 'probe.bulk',
                        {'ranking': board, 'priors': priors,
                         'preferences': preferences})
        before_events = call(ready, consumer, 'probe.changed-count', {})
        first_priors = [{'subject': b, 'per-mille': 900,
                         'label': 'strong', 'source': 'published'}]
        first_prefs = [{'a': a, 'b': b, 'choice': 'b', 'basis': 'opinion'}]
        assert bulk(first_priors, first_prefs) == '2|0|0'
        first_read = call(ready, consumer, 'probe.read-bulk', {'ranking': board})
        assert first_read == (f'{b}|900|strong|{consumer["identity"]}: published;'
                              f'{a}|{b}|b|opinion'), first_read
        assert call(ready, consumer, 'probe.changed-count', {}) == before_events + 1
        own_prior = [row for row in current(ready, attitudes, space, prior_kind)
                     if row['voice'] == agent_voice]
        own_preference = [row for row in current(ready, attitudes, space, prefer_kind)
                          if row['voice'] == agent_voice]
        assert len(own_prior) == len(own_preference) == 1
        assert all(row['subject'].startswith(f'{owner}#') for row in
                   own_prior + own_preference)
        assert own_prior[0]['prov']['source'] == f'{consumer["identity"]}: published'
        assert own_preference[0]['prov']['source'] == consumer['identity']
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': agent_lens})[0]['subject'] == b
        changed_priors = [{'subject': a, 'per-mille': 900,
                           'label': 'strong', 'source': 'published'}]
        changed_prefs = [{'a': b, 'b': a, 'choice': 'b', 'basis': 'opinion'}]
        assert bulk(changed_priors, changed_prefs) == '2|1|0'
        changed_read = call(ready, consumer, 'probe.read-bulk', {'ranking': board})
        assert changed_read == (f'{a}|900|strong|{consumer["identity"]}: published;'
                                f'{a}|{b}|a|opinion'), changed_read
        assert call(ready, consumer, 'probe.changed-count', {}) == before_events + 2
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': agent_lens})[0]['subject'] == a
        assert bulk(changed_priors, changed_prefs) == '0|0|2'
        assert call(ready, consumer, 'probe.read-bulk', {'ranking': board}) == changed_read
        assert call(ready, consumer, 'probe.changed-count', {}) == before_events + 2
        assert ok(ready, ranking_mod, 'api.order',
                  {'ranking': board, 'lens': agent_lens})[0]['subject'] == a

        # A separate demo space replays its recorded comparison under this same identity.
        demo_space = f's650-demo-{mode}'
        assert ok(ready, ranking_mod, 'api.list', {'space': demo_space}) == []
        ok(ready, attitudes, 'owner.approve',
           {'space': demo_space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        ok(ready, attitudes, 'owner.enable-role',
           {'space': demo_space, 'identity': owner, 'name': 'comparer-careful',
            'enabled': True})
        demo = ok(ready, ranking_mod, 'api.run-demo', {'space': demo_space})
        assert demo.startswith(f'{owner}#subject.ranking:')
        assert len(ok(ready, ranking_mod, 'api.entries', {'ranking': demo})) == 15
        recorded = current(ready, attitudes, demo_space, prefer_kind)
        assert len(recorded) == 1 and recorded[0]['prov']['source'] == 'recorded', recorded
        assert recorded[0]['voice'] == voice and bytes(recorded[0]['value']) == b'equal', recorded
        demo_order = ok(ready, ranking_mod, 'api.order',
                        {'ranking': demo, 'lens': LENS})
        assert len(demo_order) == 2 and {row['title'] for row in demo_order} == {
            'Arrival', 'Moonlight'}, demo_order
        assert all(row['comparisons'] == 1 for row in demo_order), demo_order
        assert demo_order[0]['score-milli'] == demo_order[1]['score-milli'], demo_order
        # The page's demo takes a fresh blind pair with pair:null after seeding.
        demo_turns = []
        for _ in range(2):
            next_pair = ok(ready, ranking_mod, 'api.next-pairs',
                           {'ranking': demo, 'lens': LENS, 'taker': voice, 'count': 1})[0]
            script_pair(ready, attitudes, agent, next_pair, '[101,113,117,97,108]')
            turn = ok(ready, ranking_mod, 'api.role-turn',
                      {'ranking': demo, 'role': 'comparer-careful', 'profile': 'careful',
                       'lens': LENS, 'pair': None})
            demo_turns.append((turn, next_pair['id']))
        assert demo_turns[0][1] != demo_turns[1][1], demo_turns
        live = current(ready, attitudes, demo_space, prefer_kind)
        assert all(any(row['id'] == turn and row['subject'] == pair_id and
                       row['voice'] == voice for row in live)
                   for turn, pair_id in demo_turns), live
        print(f'{mode}: PASS owner={owner} comparer={voice} other={consumer["identity"]}',
              flush=True)
    finally:
        stop(process)


def check_mutant(binary, folders):
    # One deliberately wrong kind owner proves the publisher test detects a local/ fallback.
    with tempfile.TemporaryDirectory(prefix='s650-mutant-') as directory:
        mutant = Path(directory) / 'ranking'
        shutil.copytree(ROOT, mutant, ignore=shutil.ignore_patterns(
            '.git', 'target', 'node_modules', '.watane-dev.json', 'logic.wasm'))
        (mutant / '.watane-dev.json').write_text(json.dumps({
            'local_providers': {'attitudes': str(folders[1])}}))
        source = mutant / 'logic/src/lib.rs'
        old = 'let id = caller::self_identity().map_err(|_| "self_identity_unavailable")?;'
        code = source.read_text()
        assert code.count(old) == 1
        source.write_text(code.replace(old, 'let id = "local/ranking".to_string();'))
        result = subprocess.run(['watane-dev', 'test', '--json', '--dir', str(mutant)],
                                text=True, capture_output=True, timeout=120)
        assert result.returncode == 0, (result.stdout, result.stderr)
        assert (mutant / 'logic.wasm').is_file()
        changed = [mutant if folder == ROOT else folder for folder in folders]
        process, ready = start(binary, 'shared', changed)
        try:
            ranking_mod = next(mod for mod in ready['mods'] if mod['local'] == 'ranking')
            assert ranking_mod['identity'] != 'local/ranking'
            result = call(ready, ranking_mod, 'api.list', {'space': 's650-mutant'})
            assert result == {'err': 'kind_not_owned'}, result
            print('shared mutant: PASS expected kind_not_owned from local/ranking kind',
                  flush=True)
        finally:
            stop(process)


def check_local_upgrade(binary, folders, main_ranking):
    """A ranking written by origin/main under local/ranking survives this build."""
    with tempfile.TemporaryDirectory(prefix='s650-local-home-') as home:
        # The current direct consumer imports S647's additive calls; it cannot
        # link against the older main provider during this first install.
        older = [main_ranking if folder == ROOT else folder for folder in folders
                 if folder not in (ROOT / 'tests/fixtures/governor',
                                   ROOT / 'tests/fixtures/direct-consumer')]
        process, ready = start(binary, 'local', older, home=home)
        try:
            mods = {mod['local']: mod for mod in ready['mods']}
            ranking, attitudes = mods['ranking'], mods['attitudes']
            assert ranking['identity'] == 'local/ranking'
            space = 's650-upgrade-home'
            assert ok(ready, ranking, 'api.list', {'space': space}) == []
            kinds = [f'local/ranking#{suffix}' for suffix in SUFFIXES]
            ok(ready, attitudes, 'owner.approve',
               {'space': space, 'identity': 'local/ranking', 'reads': kinds, 'writes': kinds})
            frame = {'title': 'Earlier ranking', 'criterion': 'Better', 'open': True,
                     'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [],
                     'judge-voices': [], 'muted-voices': [], 'archived': False}
            board = ok(ready, ranking, 'api.open-ranking', {'space': space, 'frame': frame})
            a = ok(ready, ranking, 'api.create-entry',
                   {'ranking': board, 'title': 'A', 'body': '', 'link': ''})
            b = ok(ready, ranking, 'api.create-entry',
                   {'ranking': board, 'title': 'B', 'body': '', 'link': ''})
            ok(ready, ranking, 'api.prefer-as',
               {'ranking': board, 'a': a, 'b': b, 'choice': 'a',
                'basis': 'opinion', 'voice': 'self'})
            before_list = ok(ready, ranking, 'api.list', {'space': space})
            before_entries = ok(ready, ranking, 'api.entries', {'ranking': board})
            before_order = ok(ready, ranking, 'api.order', {'ranking': board, 'lens': LENS})
            assert before_order[0]['subject'] == a
        finally:
            stop(process)
        process, ready = start(binary, 'local', folders, home=home)
        try:
            mods = {mod['local']: mod for mod in ready['mods']}
            ranking = mods['ranking']
            assert ranking['identity'] == 'local/ranking'
            assert ranking['change'] in ('update', 'unchanged'), ranking
            assert ok(ready, ranking, 'api.list', {'space': space}) == before_list
            assert ok(ready, ranking, 'api.entries', {'ranking': board}) == before_entries
            assert ok(ready, ranking, 'api.order', {'ranking': board, 'lens': LENS}) == before_order
            print('local upgrade: PASS prior home, entries and order', flush=True)
        finally:
            stop(process)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runner-src', type=Path,
                        default=Path(os.environ.get('S650_RUNNER_SRC',
                                ROOT.parent / '.s648-runner')))
    parser.add_argument('--agent', type=Path,
                        default=Path(os.environ.get('S650_AGENT_MOCK',
                                ROOT.parent / 'agentic-harness/mock')))
    parser.add_argument('--mode', choices=['all', 'local', 'shared', 'per-mod'], default='all')
    parser.add_argument('--main-ranking', type=Path,
                        help='built origin/main ranking folder for the persistent local-home check')
    args = parser.parse_args()
    runner_src, agent = args.runner_src.resolve(), args.agent.resolve()
    actual = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=runner_src,
                                     text=True).strip()
    assert actual == RUNNER_COMMIT, (actual, RUNNER_COMMIT)
    binary = runner_src / 'runner/target/debug/attitudes-release-runner'
    folders = [agent, runner_src, ROOT,
               ROOT / 'tests/fixtures/governor',
               ROOT / 'tests/fixtures/direct-consumer']
    for folder in folders:
        assert (folder / 'logic.wasm').is_file(), f'build first: {folder}'
    assert binary.is_file(), f'build runner first: {binary}'
    for mode in (('local', 'shared', 'per-mod') if args.mode == 'all' else (args.mode,)):
        check_mode(binary, mode, folders)
    if args.mode == 'all':
        check_mutant(binary, folders)
        if args.main_ranking:
            assert (args.main_ranking / 'logic.wasm').is_file(), args.main_ranking
            check_local_upgrade(binary, folders, args.main_ranking.resolve())


if __name__ == '__main__':
    main()
