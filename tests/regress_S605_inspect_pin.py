"""Confirmed pins appear in C3 inspection (TECHNICAL sections 5 and 6)."""
import json
from pathlib import Path
import tempfile

import role_e2e as r

SPACE = 's605-inspect-pin'
LENS = {'voices': [], 'basis': 'both', 'weights': []}
MOCK_COMMIT = '5d838c5d244ee97a4a5a978e329aa996c9ec9d54'


def main():
    with tempfile.TemporaryDirectory(prefix='s605-inspect-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/consumer', tmp / 'consumer')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {
            'ranking': str(tmp / 'ranking'), 'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            page = lambda name, args: r.page(preview, 'ranking', name, args)
            attitudes = lambda name, args: r.page(preview, 'attitudes', name, args)
            page('api.list', {'space': SPACE})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': r.KINDS, 'writes': r.KINDS})
            frame = {'title': 'Pin inspection', 'criterion': 'Useful', 'open': True, 'top-k': 2,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            ranking = page('api.open-ranking', {'space': SPACE, 'frame': frame})
            item = page('api.create-entry', {'ranking': ranking, 'title': 'Alpha', 'body': '', 'link': ''})
            draft = page('api.pin', {'ranking': ranking, 'subject': item, 'pinned': True, 'mode': 'draft'})
            entry = next(row['subject'] for row in page('api.pending-drafts', {'ranking': ranking}) if row['id'] == draft)
            attitudes('owner.confirm', {'space': SPACE, 'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})
            current = attitudes('api.current', {'space': SPACE, 'kinds': [f'{r.IDENTITY}#ranking.pin'], 'subjects': [entry]})
            assert current and current[0]['state'] == 'stated', current
            for target in ('self', item, entry):
                for lens in (LENS, {**LENS, 'voices': ['people-first']}):
                    rows = page('api.inspect', {'ranking': ranking, 'target': target, 'lens': lens})
                    assert any(row['id'] == current[0]['id'] and row['author'] == 'self' and row['voice'] == 'self' and row['state'] == 'stated' for row in rows), (rows, target, lens, current)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
