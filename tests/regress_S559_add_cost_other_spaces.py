"""An add in one space must not cost more as other spaces fill (#138; TECHNICAL sections 1, 6, 8)."""
import json
import os
from pathlib import Path
import tempfile
from time import perf_counter

import role_e2e as r
from regress_S559_import_scales import FRAME


def add_seconds(preview, space):
    r.page(preview, 'ranking', 'api.list', {'space': space})
    r.page(preview, 'attitudes', 'owner.approve', {'space': space,
        'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
    ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': space, 'frame': FRAME})
    timings = []
    for item in range(5):
        subject = r.page(preview, 'attitudes', 'api.subject', {'space': space,
            'kind': r.KINDS[1], 'title': f'{space} {item}', 'body': '', 'refs': []})
        started = perf_counter()
        r.page(preview, 'ranking', 'api.add', {'ranking': ranking, 'subjects': [subject]})
        timings.append(perf_counter() - started)
    return sorted(timings)[2]


def regress_s559_add_cost_other_spaces(preview):
    first = add_seconds(preview, 'run-0')
    for run in range(1, 12):  # earlier runs, each in its own space, as a long-lived preview keeps them
        last = add_seconds(preview, f'run-{run}')
    print(f'S559: median add {first:.3f}s in the first space, {last:.3f}s after 11 other spaces')
    assert last < 2 * first + 0.05, f'add grew from {first:.3f}s to {last:.3f}s with unrelated spaces'


def main():
    with tempfile.TemporaryDirectory(prefix='s559-spaces-') as directory:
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
            regress_s559_add_cost_other_spaces(preview)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
