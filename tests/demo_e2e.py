"""S284 C1 capability replay contract against pinned attitudes (TECHNICAL 6)."""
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
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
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
            order = r.page(preview, 'ranking', 'api.order', {'ranking': ranking, 'lens': lens})
            assert len(order) == 2, order  # F-ORD-1: only signalled entries have a place.
            assert {row['title'] for row in order} == {'Arrival', 'Moonlight'}, order
            assert order[0]['score-milli'] == order[1]['score-milli'], order
            standings = r.page(preview, 'ranking', 'api.standings', {'ranking': ranking, 'lens': lens, 'k': 5})
            assert len(standings) == 15, standings
            # AF2, F-AGT-1: the page's next-pairs view supplies the showcased turn.
            take = 'self'
            next_pair = r.page(preview, 'ranking', 'api.next-pairs', {'ranking':ranking,
                'lens':lens, 'taker':take, 'count':1})[0]
            subject = r.page(preview, 'attitudes', 'api.get', {'id':next_pair['id']})
            refs = [r.page(preview, 'attitudes', 'api.get', {'id':ref}) for ref in subject['refs']]
            ask = json.dumps({'type':subject['kind'], 'title':subject['title'], 'body':subject['body'],
                'refs':[{'type':ref['kind'], 'title':ref['title']} for ref in refs]}, sort_keys=True, separators=(',', ':'))
            r.page(preview, 'agent', 'script.install', {'profile':'careful', 'subject':ask,
                'answer':json.dumps([{'type':'text','text':'[97]'}], separators=(',', ':')), 'failed':False})
            r.page(preview, 'agent', 'script.allow', {'client':'local/attitudes', 'profile':'careful'})
            attitude_id = r.page(preview, 'ranking', 'api.role-turn', {'ranking':ranking,
                'role':'comparer-careful', 'profile':'careful', 'lens':lens,
                'pair':next_pair['id']})
            assert attitude_id
            stated = [row for row in r.page(preview, 'attitudes', 'api.current',
                {'space':space, 'kinds':[r.KINDS[6]], 'subjects':None}) if row['id'] == attitude_id]
            assert len(stated) == 1 and stated[0]['subject'] == next_pair['id'], stated
            assert bytes(stated[0]['value']) == b'a', stated
            updated = r.page(preview, 'ranking', 'api.order', {'ranking':ranking, 'lens':lens})
            # F-ORD-1: the new prefer, not merely another seeded row, counts in the fit.
            by_subject = {row['subject']: row for row in updated}
            for entry_id in (next_pair['a'], next_pair['b']):
                assert entry_id in by_subject and by_subject[entry_id]['comparisons'] == 1, (next_pair, updated)
            assert by_subject[next_pair['a']]['score-milli'] > by_subject[next_pair['b']]['score-milli'], updated
            assert len(updated) > len(order), (order, updated)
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
            pair = r.page(preview, 'ranking', 'api.demo-pair', {'space': other})
            assert pair, pair
            assert r.page(preview, 'ranking', 'api.list', {'space': other})[0]['frame']['title'] == 'Live ranking'
            r.page(preview, 'attitudes', 'owner.demo-space', {'space': other, 'enabled': True})
            r.page(preview, 'attitudes', 'owner.replay', {'space': other, 'identity': r.IDENTITY,
                'name': 'comparer-careful', 'item': pair, 'value': list(b'equal')})
            resumed = r.page(preview, 'ranking', 'api.run-demo', {'space': other})
            assert len(r.page(preview, 'ranking', 'api.entries', {'ranking': resumed})) == 15
            assert any(row['id'] == resumed for row in r.page(preview, 'ranking', 'api.list', {'space': other}))
            external = 's284-other-caller'
            r.page(preview, 'ranking', 'api.list', {'space': external})
            r.page(preview, 'attitudes', 'owner.approve', {'space': external, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            r.page(preview, 'attitudes', 'owner.enable-role', {'space': external, 'identity': r.IDENTITY,
                'name': 'comparer-careful', 'enabled': True})
            made = probe(preview, 'demo', {'space': external})
            assert not made.startswith('err:'), made
            assert probe(preview, 'demo', {'space': external}) == made
            assert probe(preview, 'archive', {'ranking': made}) == 'ok'
            print('S284 demo: recorded provenance, retry, order and live-space refusal passed')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'governor'))


if __name__ == '__main__':
    main()
