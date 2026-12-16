"""Slow served-preview import probe on a built-up space (TECHNICAL sections 1, 6, 8).

Only a served host shows the event delivery and state conflicts seen in #138.
"""
import json
import os
from pathlib import Path
import tempfile
from time import perf_counter

import role_e2e as r


SPACE = 's559-built-up-import'
FRAME = {'title': 'Board', 'criterion': 'Do first', 'open': True,
         'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [],
         'judge-voices': [], 'muted-voices': [], 'archived': False}


def ac1_built_up_import(preview):
    r.page(preview, 'ranking', 'api.list', {'space': SPACE})
    r.page(preview, 'attitudes', 'owner.approve', {'space': SPACE,
        'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
    for board in range(20):
        ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': SPACE,
            'frame': {**FRAME, 'title': f'Existing {board}'}})
        for item in range(30):
            r.page(preview, 'ranking', 'api.create-entry', {'ranking': ranking,
                'title': f'Existing {board}/{item}', 'body': '', 'link': ''})
        print(f'S559: populated board {board + 1}/20', flush=True)
    ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': SPACE,
        'frame': {**FRAME, 'title': 'Import destination'}})
    started = perf_counter()
    for item in range(30):
        subject = r.page(preview, 'attitudes', 'api.subject', {'space': SPACE,
            'kind': r.KINDS[1], 'title': f'Imported {item}', 'body': '', 'refs': []})
        one = perf_counter()
        r.page(preview, 'ranking', 'api.add', {'ranking': ranking, 'subjects': [subject]})
        elapsed = perf_counter() - one
        assert elapsed < 2, f'add {item} took {elapsed:.2f}s'  # F-API-1, F-RNK-3
    elapsed = perf_counter() - started
    assert elapsed < 60, f'30 imports took {elapsed:.2f}s'  # F-API-1
    print(f'S559: 30 imports after 600 existing entries took {elapsed:.2f}s')


def main():
    with tempfile.TemporaryDirectory(prefix='s559-import-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(Path(os.environ.get('RANKING_SOURCE', r.ROOT)), tmp / 'ranking')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir',
                str(tmp / 'ranking')).splitlines()[-1])['result']
            ac1_built_up_import(preview)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
