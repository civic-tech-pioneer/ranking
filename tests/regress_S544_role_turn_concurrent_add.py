"""An offered pair's role turn counts even when another writer changes the ranking."""
import json
from pathlib import Path
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

import role_e2e as r
import regress_S544_add_scales as scale


SPACE = 's544-turn-concurrent'
LENS = {'voices': [], 'basis': 'both', 'weights': []}
FRAME = {'title': 'Films', 'criterion': 'Which film is better made?', 'open': True,
         'top-k': 1, 'comparer-profiles': ['careful'], 'judge-profiles': [],
         'judge-voices': [], 'muted-voices': [], 'archived': False}


def ask_for(preview, pair):
    subject = r.page(preview, 'attitudes', 'api.get', {'id': pair})
    refs = [r.page(preview, 'attitudes', 'api.get', {'id': ref}) for ref in subject['refs']]
    return json.dumps({'type': subject['kind'], 'title': subject['title'],
        'body': subject['body'], 'refs': [{'type': ref['kind'], 'title': ref['title']} for ref in refs]},
        sort_keys=True, separators=(',', ':'))


def held(preview, pair):
    ask = ask_for(preview, pair)
    r.page(preview, 'agent', 'script.install', {'profile': 'careful', 'subject': ask,
        'answer': json.dumps([{'type': 'text', 'text': '[97]'}], separators=(',', ':')),
        'failed': False})
    r.page(preview, 'agent', 'script.hold', {'profile': 'careful', 'subject': ask})
    return ask


def claimed(preview, pairs):
    for _ in range(100):
        claims = r.page(preview, 'attitudes', 'api.claims', {'space': SPACE})
        if all(any(claim['item'] == pair for claim in claims) for pair in pairs):
            return
        time.sleep(0.05)
    raise AssertionError(f'role claims were not held for {pairs}: {claims}')


def release(preview, asks):
    for ask in asks:
        r.page(preview, 'agent', 'script.release', {'profile': 'careful', 'subject': ask})


def turn(preview, ranking, pair):
    try:
        return r.role_result(preview, {'ranking': ranking, 'role': 'comparer-careful',
            'profile': 'careful', 'lens': LENS, 'pair': pair})
    except Exception as error:
        return f'{type(error).__name__}: {error}'


def counted(preview, ranking):
    standing = r.page(preview, 'ranking', 'api.standings',
        {'ranking': ranking, 'lens': LENS, 'k': 0})
    return sum(row['comparisons'] for row in standing) // 2


def add(preview, ranking, title):
    return r.page(preview, 'ranking', 'api.create-entry',
        {'ranking': ranking, 'title': title, 'body': '', 'link': ''})


def offers(preview, ranking, count):
    return [pair['id'] for pair in r.page(preview, 'ranking', 'api.next-pairs',
        {'ranking': ranking, 'lens': LENS,
         'taker': 'agent:local/ranking/comparer-careful/careful', 'count': count})]


def main():
    with tempfile.TemporaryDirectory(prefix='s544-turn-concurrent-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir',
                str(tmp / 'ranking')).splitlines()[-1])['result']
            r.page(preview, 'ranking', 'api.list', {'space': SPACE})
            r.page(preview, 'attitudes', 'owner.approve', {'space': SPACE,
                'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
            ranking = r.page(preview, 'ranking', 'api.open-ranking',
                {'space': SPACE, 'frame': FRAME})
            add(preview, ranking, 'Arrival')
            add(preview, ranking, 'Moonlight')
            pair = offers(preview, ranking, 1)[0]
            ask = held(preview, pair)
            r.page(preview, 'agent', 'script.allow',
                {'client': 'local/attitudes', 'profile': 'careful'})
            r.page(preview, 'attitudes', 'owner.enable-role', {'space': SPACE,
                'identity': r.IDENTITY, 'name': 'comparer-careful', 'enabled': True})
            with ThreadPoolExecutor(max_workers=1) as pool:
                pending = pool.submit(turn, preview, ranking, pair)
                try:
                    claimed(preview, [pair])
                    add(preview, ranking, 'Plant trees')
                finally:
                    release(preview, [ask])
                result = pending.result(timeout=60)
            count = counted(preview, ranking)
            assert isinstance(result, dict) and 'ok' in result and count == 1, (
                f'regress_S544_role_turn_concurrent_add: role-turn returned {result!r}, '
                f'{count} preference(s) counted; expected an attitude id and 1')  # F-AGT-1, F-ORD-1

            second = r.page(preview, 'ranking', 'api.open-ranking',
                {'space': SPACE, 'frame': {**FRAME, 'title': 'Parallel turns'}})
            for title in ['A', 'B', 'C']:
                add(preview, second, title)
            pairs = offers(preview, second, 2)
            assert len(pairs) == 2 and pairs[0] != pairs[1], pairs
            asks = [held(preview, pair) for pair in pairs]
            with ThreadPoolExecutor(max_workers=2) as pool:
                turns = [pool.submit(turn, preview, second, pair) for pair in pairs]
                try:
                    claimed(preview, pairs)
                finally:
                    release(preview, asks)
                results = [pending.result(timeout=60) for pending in turns]
            count = counted(preview, second)
            assert all(isinstance(result, dict) and 'ok' in result for result in results) and count == 2, (
                f'regress_S544_role_turn_concurrent_add: parallel turns returned {results!r}, '
                f'{count} preference(s) counted; expected two attitude ids and 2')  # F-AGT-1, F-ORD-1
            scale.check(preview, SPACE)
            print('regress S544: turn with add and two parallel turns counted')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
