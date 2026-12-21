"""Slow real-host C1-SP regression at 17 triage-sized spaces (TECHNICAL 6, 8).

Only a served provider can show how bare changed-event delivery scales with a built-up home.
"""
import json
import os
from pathlib import Path
import tempfile

import role_e2e as r
from regress_S559_import_scales import FRAME, import_thirty, open_space


def main():
    with tempfile.TemporaryDirectory(prefix='s594-spaces-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(Path(os.environ.get('RANKING_SOURCE', r.ROOT)), tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/consumer', tmp / 'consumer')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'ranking': str(tmp / 'ranking'),
                                'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir',
                str(tmp / 'consumer')).splitlines()[-1])['result']
            first = open_space(preview, 's594-first')
            fresh = import_thirty(preview, 's594-first', first)
            for index in range(16):
                space = f's594-other-{index}'
                open_space(preview, space)
                for board in range(2):
                    ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space': space,
                        'frame': {**FRAME, 'title': f'Existing {index}/{board}'}})
                    for item in range(10):
                        r.page(preview, 'ranking', 'api.create-entry', {'ranking': ranking,
                            'title': f'Existing {index}/{board}/{item}', 'body': '', 'link': ''})
            built = import_thirty(preview, 's594-first', first)
            print(f'S594 C1-SP: 30 imports fresh {fresh:.2f}s, after 16 other spaces {built:.2f}s')
            assert built <= fresh + 10.0, (fresh, built)  # C1-SP / F-API-1: scoped event work
            first_subject = r.page(preview, 'attitudes', 'api.subject', {'space': 's594-first',
                'kind': r.KINDS[1], 'title': 'First preference item', 'body': '', 'refs': []})
            r.page(preview, 'ranking', 'api.add', {'ranking': first, 'subjects': [first_subject]})
            second_subject = r.page(preview, 'attitudes', 'api.subject', {'space': 's594-first',
                'kind': r.KINDS[1], 'title': 'Second preference item', 'body': '', 'refs': []})
            r.page(preview, 'ranking', 'api.add', {'ranking': first, 'subjects': [second_subject]})
            draft = r.page(preview, 'ranking', 'api.prefer', {'ranking': first,
                'a': first_subject, 'b': second_subject, 'choice': 'b',
                'basis': 'opinion', 'mode': 'draft'})
            before_event = r.mcp(preview, 'changed-count', {})
            r.page(preview, 'attitudes', 'owner.confirm', {'space': 's594-first',
                'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})
            assert r.mcp(preview, 'changed-count', {}) > before_event  # C1-SP / F-ORD-1
            params = {'ranking': first, 'lens': {'voices': [], 'basis': 'both', 'weights': []}}
            order = r.page(preview, 'ranking', 'api.order', params)
            assert [row['subject'] for row in order].index(second_subject) < [row['subject'] for row in order].index(first_subject), order  # C1-SP / F-ORD-1
            before_unrelated = r.mcp(preview, 'changed-count', {})
            r.page(preview, 'attitudes', 'api.subject', {'space': 's594-other-0',
                'kind': r.KINDS[1], 'title': 'Unrelated change', 'body': '', 'refs': []})
            assert r.page(preview, 'ranking', 'api.order', params) == order  # C1-SP / F-ORD-1
            assert r.mcp(preview, 'changed-count', {}) == before_unrelated  # C1-SP / F-ORD-1
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
