"""Published 0.2.0 consumer and home upgrade (TECHNICAL sections 1, 6, 9; F-API-1)."""

import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from s650_published_e2e import ROOT, LENS, SUFFIXES, call, ok, start, stop

RANKING_OLD = 'e07e261d3d8f102d8ba77a041c89462bc9260fd0'
ATTITUDES_OLD = '16a2c0de5734a6125f17f0d3cbc0ae8819293ba7'
REPOS = {'ranking': 'https://github.com/civic-tech-pioneer/ranking.git',
         'attitudes': 'https://github.com/civic-tech-pioneer/attitudes.git'}


def command(*args, cwd=None):
    result = subprocess.run(args, cwd=cwd, text=True, capture_output=True,
                            timeout=300, check=True)
    return result.stdout.strip()


def published_source(folder, name, revision):
    source = folder / name
    source.mkdir()
    command('git', 'init', '-q', cwd=source)
    command('git', 'fetch', '--depth', '1', '--no-tags', REPOS[name], revision, cwd=source)
    command('git', 'checkout', '-q', '--detach', 'FETCH_HEAD', cwd=source)
    assert command('git', 'rev-parse', 'HEAD', cwd=source) == revision
    return source


def provider(folder, providers):
    (folder / '.watane-dev.json').write_text(json.dumps({'local_providers': providers}))


def build_published(folder, agent):
    old_attitudes = published_source(folder, 'attitudes', ATTITUDES_OLD)
    old_ranking = published_source(folder, 'ranking', RANKING_OLD)
    old_consumer = old_ranking / 'tests/fixtures/consumer'
    provider(old_attitudes, {'agent': str(agent)})
    provider(old_ranking, {'attitudes': str(old_attitudes)})
    provider(old_consumer, {'ranking': str(old_ranking), 'attitudes': str(old_attitudes)})
    for mod in (old_attitudes, old_ranking, old_consumer):
        command('watane-dev', 'test', '--dir', str(mod))
        assert (mod / 'logic.wasm').is_file(), mod
    return old_attitudes, old_ranking, old_consumer


def snapshot(ready, ranking, attitudes, space, board):
    statements = ok(ready, attitudes, 'api.current',
                    {'space': space, 'kinds': [f'{ranking["identity"]}#{kind}'
                                               for kind in SUFFIXES if kind.startswith('ranking.')],
                     'subjects': None})
    drafts = ok(ready, attitudes, 'api.drafts', {'space': space})
    entries = ok(ready, ranking, 'api.entries', {'ranking': board})
    pending = {board, *(row['subject'] for row in entries),
               *(row['subject'] for row in statements + drafts)}
    objects = {}
    while pending:
        subject = pending.pop()
        if subject in objects:
            continue
        obj = ok(ready, attitudes, 'api.get', {'id': subject})
        objects[subject] = obj
        pending.update(ref for ref in obj['refs'] if ref not in objects)
    return {
        'objects': objects,
        'list': ok(ready, ranking, 'api.list', {'space': space}),
        'entries': entries,
        'statements': statements,
        'drafts': drafts,
        'approval': ok(ready, attitudes, 'owner.access', {'space': space}),
        'roles': ok(ready, attitudes, 'api.roles', {'space': space}),
        'order': ok(ready, ranking, 'api.order', {'ranking': board, 'lens': LENS}),
    }


def check_upgrade(binary, agent, current_attitudes, old, mode, home):
    old_attitudes, old_ranking, old_consumer = old
    space = f'published-upgrade-{mode}'
    first, ready = start(binary, mode, [agent, old_attitudes, old_ranking, old_consumer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking, attitudes, consumer = (mods[name] for name in
                                        ('ranking', 'attitudes', 'ranking-consumer'))
        assert ranking['change'] == attitudes['change'] == 'new', mods
        assert call(ready, consumer, 'probe.ping', {}) is True
        assert call(ready, consumer, 'probe.self-read-refused', {}) is True  # F-API-1: old C3 calls
        owner = ranking['identity']
        if mode == 'local':
            assert owner == 'local/ranking'
        else:
            assert owner.split('/')[0] == attitudes['identity'].split('/')[0]
        kinds = [f'{owner}#{name}' for name in SUFFIXES]
        listing = call(ready, ranking, 'api.list', {'space': space})
        assert listing == {'ok': []}, f'e07e261 cannot write a {mode} home: {listing}'
        ok(ready, attitudes, 'owner.approve',
           {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        frame = {'title': 'Saved priorities', 'criterion': 'Most useful', 'open': True,
                 'top-k': 2, 'comparer-profiles': ['careful'], 'judge-profiles': [],
                 'judge-voices': [], 'muted-voices': [], 'archived': False}
        board = ok(ready, ranking, 'api.open-ranking', {'space': space, 'frame': frame})
        a = ok(ready, ranking, 'api.create-entry',
               {'ranking': board, 'title': 'A', 'body': '', 'link': ''})
        b = ok(ready, ranking, 'api.create-entry',
               {'ranking': board, 'title': 'B', 'body': '', 'link': ''})
        relation = ok(ready, ranking, 'api.prefer',
                      {'ranking': board, 'a': a, 'b': b, 'choice': 'a',
                       'basis': 'opinion', 'mode': 'draft'})
        ok(ready, attitudes, 'owner.confirm',
           {'space': space, 'decisions': [{'id': relation, 'action': 'confirm',
                                           'value': None}]})
        pending = ok(ready, ranking, 'api.pin',
                     {'ranking': board, 'subject': a, 'pinned': True, 'mode': 'draft'})
        ok(ready, attitudes, 'owner.enable-role',
           {'space': space, 'identity': owner, 'name': 'comparer-careful', 'enabled': True})
        before = snapshot(ready, ranking, attitudes, space, board)
        assert before['entries'] and before['statements'] and before['drafts'], before
        assert any(row['id'] == pending for row in before['drafts']), before['drafts']
        assert any(row['name'] == 'comparer-careful' and row['enabled'] for row in before['roles'])
        assert before['order'][0]['subject'] == a
    finally:
        stop(first)

    second, ready = start(binary, mode, [agent, current_attitudes, ROOT, old_consumer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking2, attitudes2, consumer2 = (mods[name] for name in
                                           ('ranking', 'attitudes', 'ranking-consumer'))
        assert ranking2['identity'] == ranking['identity'] and ranking2['change'] == 'update', (ranking, ranking2)
        assert attitudes2['identity'] == attitudes['identity'] and attitudes2['change'] == 'update', (attitudes, attitudes2)
        assert consumer2['identity'] == consumer['identity'], (consumer, consumer2)
        assert call(ready, consumer2, 'probe.ping', {}) is True
        assert call(ready, consumer2, 'probe.self-read-refused', {}) is True
        assert snapshot(ready, ranking2, attitudes2, space, board) == before
        # F-AGT-7: an older approval did not grant the new direct self path.
        assert owner not in ok(ready, attitudes2, 'owner.self-state-access', {'space': space})
        assert call(ready, ranking2, 'api.prefer-as',
                    {'ranking': board, 'a': a, 'b': b, 'choice': 'b',
                     'basis': 'opinion', 'voice': 'self'}) == {'err': 'self_state_not_granted'}
        print(f'{mode}: published consumer links, both mods update, saved home reads identically', flush=True)
    finally:
        stop(second)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runner-src', type=Path, required=True)
    parser.add_argument('--agent', type=Path, required=True)
    parser.add_argument('--attitudes', type=Path, required=True)
    parser.add_argument('--mode', choices=['all', 'local', 'shared'], default='all')
    args = parser.parse_args()
    runner = args.runner_src.resolve() / 'runner/target/debug/attitudes-release-runner'
    agent, attitudes = args.agent.resolve(), args.attitudes.resolve()
    for mod in (agent, attitudes, ROOT):
        assert (mod / 'logic.wasm').is_file(), mod
    with tempfile.TemporaryDirectory(dir=ROOT.parent, prefix='.release-upgrade-') as scratch:
        folder = Path(scratch)
        old = build_published(folder, agent)
        for mode in (('local', 'shared') if args.mode == 'all' else (args.mode,)):
            check_upgrade(runner, agent, attitudes, old, mode, folder / f'{mode}-home')


if __name__ == '__main__':
    main()
