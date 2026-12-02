"""S284 C1 capability replay contract against attitudes main (TECHNICAL 6)."""
import json
from pathlib import Path
import tempfile
import role_e2e as r
from govern_e2e import probe


def main():
    cassette = json.loads((r.ROOT / 'ui-src/public/demo-cassette.json').read_text())
    assert bytes(cassette['answer']) == b'equal'
    with tempfile.TemporaryDirectory(prefix='s284-demo-') as directory:
        tmp = Path(directory)
        preview = None
        r.command('git', 'clone', '--quiet', '--depth', '1', '--branch', 'main', r.ATTITUDES_REPO, str(tmp / 'source-attitudes'))
        r.command('git', 'clone', '--quiet', '--depth', '1', r.MOCK_REPO, str(tmp / 'source-agent'))
        for source, name in [(r.ROOT, 'ranking'), (r.ROOT / 'tests/fixtures/governor', 'governor'),
                             (tmp / 'source-attitudes', 'attitudes'), (tmp / 'source-agent/mock', 'agent')]:
            r.copy_mod(source, tmp / name)
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'governor/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'governor')).splitlines()[-1])['result']
            space = 's284-recorded'
            r.page(preview, 'ranking', 'api.list', {'space': space})
            r.page(preview, 'attitudes', 'owner.approve', {'space': space, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            assert r.page(preview, 'ranking', 'api.run-demo', {'space': space}, expect_error=True) == 'role_disabled'
            assert r.page(preview, 'ranking', 'api.list', {'space': space}) == []
            r.page(preview, 'attitudes', 'owner.enable-role', {'space': space, 'identity': r.IDENTITY,
                'name': 'comparer-careful', 'enabled': True})
            ranking = r.page(preview, 'ranking', 'api.run-demo', {'space': space})
            assert r.page(preview, 'ranking', 'api.run-demo', {'space': space}) == ranking
            entries = r.page(preview, 'ranking', 'api.entries', {'ranking': ranking})
            assert len(entries) == 15, entries
            current = r.page(preview, 'attitudes', 'api.current', {'space': space,
                'kinds': [r.KINDS[6]], 'subjects': None})
            assert len(current) == 1 and current[0]['prov']['source'] == 'recorded', current
            assert current[0]['voice'].endswith('/comparer-careful/careful'), current
            lens = {'voices': [], 'basis': 'both', 'weights': []}
            assert r.page(preview, 'ranking', 'api.order', {'ranking': ranking, 'lens': lens})
            other = 's284-live'
            r.page(preview, 'ranking', 'api.list', {'space': other})
            r.page(preview, 'attitudes', 'owner.approve', {'space': other, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            r.page(preview, 'attitudes', 'owner.enable-role', {'space': other, 'identity': r.IDENTITY,
                'name': 'comparer-careful', 'enabled': True})
            r.page(preview, 'attitudes', 'api.subject', {'space': other, 'kind': r.KINDS[1],
                'title': 'Live', 'body': '', 'refs': []})
            # A normal live frame is enough to bar replay in this space.
            r.page(preview, 'ranking', 'api.open-ranking', {'space': other, 'frame': {
                'title': 'Live ranking', 'criterion': 'now', 'open': True, 'top-k': 5,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [],
                'muted-voices': [], 'archived': False}})
            assert r.page(preview, 'ranking', 'api.run-demo', {'space': other}, expect_error=True) == 'live_attitudes_present'
            external = 's284-other-caller'
            r.page(preview, 'ranking', 'api.list', {'space': external})
            r.page(preview, 'attitudes', 'owner.approve', {'space': external, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            r.page(preview, 'attitudes', 'owner.enable-role', {'space': external, 'identity': r.IDENTITY,
                'name': 'comparer-careful', 'enabled': True})
            made = probe(preview, 'demo', {'space': external})
            assert not made.startswith('err:'), made
            assert probe(preview, 'demo', {'space': external}) == made
            print('S284 demo: recorded provenance, retry, order and live-space refusal passed')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'governor'))


if __name__ == '__main__':
    main()
