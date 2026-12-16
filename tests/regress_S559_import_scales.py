"""Slow served-preview import probe across built-up spaces (TECHNICAL sections 1, 6, 8).

Only a served host shows the event delivery and state conflicts seen in #138.
"""
import json
import os
from pathlib import Path
import tempfile
from concurrent.futures import ThreadPoolExecutor
from time import perf_counter
from urllib.error import HTTPError

import role_e2e as r


SPACE = 's559-built-up-import'
FRAME = {'title': 'Board', 'criterion': 'Do first', 'open': True,
         'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [],
         'judge-voices': [], 'muted-voices': [], 'archived': False}


def open_space(preview, space):
    r.page(preview, 'ranking', 'api.list', {'space': space})
    r.page(preview, 'attitudes', 'owner.approve', {'space': space,
        'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
    return r.page(preview, 'ranking', 'api.open-ranking', {'space': space, 'frame': FRAME})


def import_thirty(preview, space, ranking):
    started = perf_counter()
    for item in range(30):
        subject = r.page(preview, 'attitudes', 'api.subject', {'space': space,
            'kind': r.KINDS[1], 'title': f'{space} imported {item}', 'body': '', 'refs': []})
        one = perf_counter()
        r.page(preview, 'ranking', 'api.add', {'ranking': ranking, 'subjects': [subject]})
        elapsed = perf_counter() - one
        assert elapsed < 2, f'add {item} took {elapsed:.2f}s'  # F-API-1, F-RNK-3
    elapsed = perf_counter() - started
    assert elapsed < 60, f'30 imports took {elapsed:.2f}s'  # F-API-1
    return elapsed


def ac1_built_up_import(preview):
    first_space = f'{SPACE}-first'
    first = import_thirty(preview, first_space, open_space(preview, first_space))
    for run in range(11):
        space = f'{SPACE}-run-{run}'
        open_space(preview, space)
        for board in range(2):
            ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': space,
                'frame': {**FRAME, 'title': f'Existing {run}/{board}'}})
            for item in range(10):
                r.page(preview, 'ranking', 'api.create-entry', {'ranking': ranking,
                    'title': f'Existing {run}/{board}/{item}', 'body': '', 'link': ''})
    last_space = f'{SPACE}-last'
    last_ranking = open_space(preview, last_space)
    last = import_thirty(preview, last_space, last_ranking)
    print(f'S559: 30 imports first {first:.2f}s, after 11 other spaces {last:.2f}s')
    # The full-stack cost may grow with other spaces (TECHNICAL section 8).
    # The per-add and whole-import ceilings in import_thirty remain the budget.
    return last_space, last_ranking


def ac2_no_hidden_index_conflict(preview, space, ranking):
    subjects = [r.page(preview, 'attitudes', 'api.subject', {'space': space,
        'kind': r.KINDS[1], 'title': f'Overlapping {item}', 'body': '', 'refs': []})
        for item in range(4)]
    ok_subjects = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(r.page, preview, 'ranking', 'api.add',
            {'ranking': ranking, 'subjects': [subject]}) for subject in subjects]
        for subject, future in zip(subjects, futures):
            try:
                future.result(timeout=r.HTTP_TIMEOUT + 5)
                ok_subjects.append(subject)
            except HTTPError as error:
                assert error.code == 409, error  # F-API-1: the losing add sees a conflict
            except AssertionError as error:
                assert 'conflict' in str(error), error  # F-API-1
    entries = r.page(preview, 'ranking', 'api.entries', {'ranking': ranking})
    assert set(ok_subjects) <= {row['subject'] for row in entries}  # F-API-1
    lines = Path(preview['log']).read_text().splitlines()
    assert not [line for line in lines if 'event delivery limit reached' in line], (
        'event deliveries were dropped')  # F-API-1
    conflicts = [line for line in lines if 'event mods:attitudes/changes' in line
        and 'ranking-index' in line and 'conflict' in line.lower()]
    assert not conflicts, f'hidden ranking-index event conflicts: {conflicts}'  # F-API-1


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
            space, ranking = ac1_built_up_import(preview)
            ac2_no_hidden_index_conflict(preview, space, ranking)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
