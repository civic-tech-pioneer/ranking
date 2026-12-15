"""Keep a ranking add bounded as its entry count grows (TECHNICAL sections 5–6)."""
import json
from pathlib import Path
import tempfile
from time import perf_counter

import role_e2e as r

ENTRIES = 40
BUDGET = 2.0


def main():
    with tempfile.TemporaryDirectory(prefix='s544-add-scales-') as directory:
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
            space = 's544-add-scales'
            r.page(preview, 'ranking', 'api.list', {'space': space})
            r.page(preview, 'attitudes', 'owner.approve', {'space': space,
                'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
            ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': space,
                'frame': {'title': 'Scale', 'criterion': 'Urgency', 'open': True,
                    'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [],
                    'judge-voices': [], 'muted-voices': [], 'archived': False}})
            took = 0.0
            for i in range(ENTRIES):
                start = perf_counter()
                r.page(preview, 'ranking', 'api.create-entry', {'ranking': ranking,
                    'title': f'Item {i}', 'body': '', 'link': ''})
                took = perf_counter() - start
            assert took < BUDGET, (
                f'regress_S544_add_scales: add #{ENTRIES} took {took:.1f}s '
                f'(budget {BUDGET}s)')  # F-RNK-5, F-API-1
            print(f'regress S544: add #{ENTRIES} took {took:.2f}s')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
