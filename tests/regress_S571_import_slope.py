"""Slow served-preview import probe across spaces (TECHNICAL sections 6 and 8).

Only a served host captures the stack's changed-event scans across stored spaces.
"""
import json
import os
from pathlib import Path
import tempfile

import role_e2e as r
from regress_S559_import_scales import import_thirty, open_space


def regress_s571_import_grows_with_spaces(preview):
    fresh = import_thirty(preview, 'fresh', open_space(preview, 'fresh'))
    for run in range(4):  # earlier imports, each in its own space
        import_thirty(preview, f'run-{run}', open_space(preview, f'run-{run}'))
    built = import_thirty(preview, 'built', open_space(preview, 'built'))
    assert built < 2 * fresh + 2, (f'import grew from {fresh:.2f}s to {built:.2f}s '
                                   'with 150 entries elsewhere')  # F-API-1, F-RNK-3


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
