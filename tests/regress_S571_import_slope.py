"""Slow served-preview import probe across spaces (TECHNICAL sections 6 and 8).

Only a served host captures the stack's changed-event scans across stored spaces.
"""
import json
import os
from pathlib import Path
import tempfile

import role_e2e as r
from regress_S559_import_scales import FRAME, ac2_no_hidden_index_conflict, import_thirty, open_space


def regress_s571_import_grows_with_spaces(preview):
    # Each other space has two boards, one 30-item import and 10 own entries.
    # The home space gains a board and a 30-item import at each checkpoint.
    # Only this served preview exercises the host's changed-event delivery.
    home = 's571-home'
    fresh = import_thirty(preview, home, open_space(preview, home))
    previous_count, previous_time = 0, fresh
    print(f'S571: fresh 30-item import {fresh:.2f}s', flush=True)
    for run in range(1, 17):
        space = f's571-other-{run}'
        first = open_space(preview, space)
        second = r.page(preview, 'ranking', 'api.open-ranking', {'space': space,
            'frame': {**FRAME, 'title': f'Other board {run}'}})
        import_thirty(preview, space, first)
        for item in range(10):
            r.page(preview, 'ranking', 'api.create-entry', {'ranking': second,
                'title': f'Other {run}/{item}', 'body': '', 'link': ''})
        if run not in (4, 8, 16):
            continue
        board = r.page(preview, 'ranking', 'api.open-ranking', {'space': home,
            'frame': {**FRAME, 'title': f'Home board {run}'}})
        elapsed = import_thirty(preview, home, board)
        slope = (elapsed - previous_time) / (run - previous_count)
        print(f'S571: after {run} triage-sized spaces {elapsed:.2f}s; '
              f'interval slope {slope:.2f}s/space', flush=True)
        assert elapsed <= previous_time + 5.0 * (run - previous_count) + 3.0, (
            f'import slope grew above 5s/space: {previous_time:.2f}s at '
            f'{previous_count} spaces, {elapsed:.2f}s at {run} spaces')  # F-API-1
        previous_count, previous_time = run, elapsed
    ac2_no_hidden_index_conflict(preview, home, board)  # F-API-1: delivery did not hide an index conflict.


def main():
    with tempfile.TemporaryDirectory(prefix='s571-slope-') as directory:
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
            regress_s571_import_grows_with_spaces(preview)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
