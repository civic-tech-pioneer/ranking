"""S627 C3 contract against attitudes main (TECHNICAL 6, 10)."""
import json
from pathlib import Path
import subprocess
import tempfile
import role_e2e as r
from regress_S627_agent_pin_agents_lens import check as agent_pin_check
from adv_s627_attribution_scope import check as attribution_scope_check

SPACE = 's627-direct'
LENS = {'voices': [], 'basis': 'both', 'weights': []}
KINDS = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']
PREFER, PIN, TIER, PRIOR = (f'{r.IDENTITY}#ranking.{kind}' for kind in ('prefer', 'pin', 'tier', 'prior'))


def main():
    with tempfile.TemporaryDirectory(prefix='s627-direct-', dir=r.ROOT.parent) as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/direct-consumer', tmp / 'consumer')
        r.copy_mod(r.ROOT / 'tests/fixtures/governor', tmp / 'governor')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {
            'ranking': str(tmp / 'ranking'), 'ranking-governor': str(tmp / 'governor')}}))
        (tmp / 'governor/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            rank = lambda name, args, **kw: r.page(preview, 'ranking', name, args, **kw)
            attitudes = lambda name, args: r.page(preview, 'attitudes', name, args)
            mod = lambda name, args: r.mcp(preview, name, args)
            rank('api.list', {'space': SPACE})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            frame = {'title': 'C3 direct', 'criterion': 'First', 'open': True, 'top-k': 2,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            ranking = rank('api.open-ranking', {'space': SPACE, 'frame': frame})
            a = rank('api.create-entry', {'ranking': ranking, 'title': 'A', 'body': '', 'link': ''})
            b = rank('api.create-entry', {'ranking': ranking, 'title': 'B', 'body': '', 'link': ''})
            pair = rank('api.next-pairs', {'ranking': ranking, 'lens': LENS, 'taker': 'self', 'count': 1})[0]['id']
            current = lambda kind: attitudes('api.current', {'space': SPACE, 'kinds': [kind], 'subjects': None})
            c = rank('api.create-entry', {'ranking': ranking, 'title': 'C', 'body': '', 'link': ''})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': []})
            denied = rank('api.prefer-as', {'ranking': ranking, 'a': a, 'b': c, 'choice': 'a',
                'basis': 'opinion', 'voice': 'self'}, expect_error=True)
            assert denied == 'not_granted', denied
            assert current(PREFER) == []
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            assert rank('api.attributions', {'ranking': ranking, 'ids': ['ghost'] * 1025}, expect_error=True) == 'list_too_large'
            d = rank('api.create-entry', {'ranking': ranking, 'title': 'D', 'body': '', 'link': ''})
            e = rank('api.create-entry', {'ranking': ranking, 'title': 'E', 'body': '', 'link': ''})
            first_gap = int(d.rsplit(':', 1)[1]) - int(c.rsplit(':', 1)[1])
            normal_gap = int(e.rsplit(':', 1)[1]) - int(d.rsplit(':', 1)[1])
            assert first_gap == normal_gap, (c, d, e, 'refusal created a pair subject')
            direct = lambda kind, subject, other, value, voice: mod('direct', {'ranking': ranking, 'kind': kind,
                'a': subject, 'b': other, 'value': value, 'voice': voice})
            retract = lambda kind, a, voice, b=None: mod('retract-direct', {'ranking': ranking, 'kind': kind,
                'a': a, 'b': b, 'voice': voice})
            # F-AGT-7 / F-PRF-3: the page and another mod both state, replace and retract without drafts.
            before_version = rank('api.order-version', {'ranking': ranking})
            person = rank('api.prefer-as', {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'voice': 'self'})
            assert current(PREFER)[0]['id'] == person
            assert rank('api.order-version', {'ranking': ranking}) != before_version
            assert rank('api.order', {'ranking': ranking, 'lens': LENS})[0]['subject'] == a
            assert rank('api.pending-drafts', {'ranking': ranking}) == []
            agent = direct('prefer', a, b, 'b', 'agent')
            assert not agent.startswith('err:'), agent
            assert len(current(PREFER)) == 2, current(PREFER)
            second_mod = direct('other-prefer', a, b, 'a', 'agent')
            assert not second_mod.startswith('err:'), second_mod
            assert len(current(PREFER)) == 3, current(PREFER)
            assert rank('api.agent-voices', {'ranking': ranking}) == [
                'agent:local/ranking/for:local/ranking-consumer',
                'agent:local/ranking/for:local/ranking-governor',
            ]  # S634-1 AC1 F-AGT-4: only these mod agents spoke here.
            assert mod('voice-names', {'ranking': ranking}) == 'err:creator_page_only'  # R1.1: only a governor sees mod voices.
            names = {row['named-mod'] for row in rank('api.attributions', {'ranking': ranking, 'ids': [agent, second_mod]})}
            assert names == {'local/ranking-consumer', 'local/ranking-governor'}, names
            inspected = rank('api.inspect', {'ranking': ranking, 'target': pair, 'lens': LENS})
            assert any(row['id'] == agent and row['source'] == 'local/ranking-consumer' for row in inspected), inspected
            attribution = rank('api.attributions', {'ranking': ranking, 'ids': [agent]})[0]
            assert attribution['named-mod'] == 'local/ranking-consumer' and attribution['stated-by'] == r.IDENTITY, attribution
            assert direct('prefer', a, b, 'equal', 'agent') != agent
            assert len(current(PREFER)) == 3
            assert retract('prefer', a, 'agent') == 'err:second_entry_required'
            assert retract('prefer', b, 'agent', a) == 'ok'
            assert len(current(PREFER)) == 2
            # The second mod retains its distinct agent statement.
            assert second_mod in {row['id'] for row in current(PREFER)}
            rank('api.retract-as', {'ranking': ranking, 'a': a, 'b': b, 'kind': 'prefer', 'voice': 'self'})
            assert {row['id'] for row in current(PREFER)} == {second_mod}
            through_mod = direct('prefer', a, b, 'a', 'self')
            assert not through_mod.startswith('err:'), through_mod
            inspected = rank('api.inspect', {'ranking': ranking, 'target': pair, 'lens': LENS})
            assert any(row['id'] == through_mod and row['source'] == 'local/ranking-consumer' for row in inspected), inspected
            assert retract('prefer', a, 'self', b) == 'ok'
            assert retract('prefer', a, 'self', b) == 'ok'  # D0.1: existing mod caller stays idempotent.
            assert rank('api.retract-as', {'ranking': ranking, 'a': a, 'b': b, 'kind': 'prefer',
                'voice': 'self'}, expect_error=True) == 'statement_missing'  # S634 page still names the absence.
            assert {row['id'] for row in current(PREFER)} == {second_mod}
            for prior, kind, value in [('tiers', 'tier', 'S'), ('stated', 'prior', '800')]:
                rank('api.choose-prior', {'ranking': ranking, 'prior': prior})
                page_args = {'ranking': ranking, 'subject': a, 'voice': 'self'}
                page_args.update({'tier': value} if kind == 'tier' else {'per-mille': 800, 'label': 'high', 'source': 'page'})
                own = rank(f'api.{kind}-as', page_args)
                assert any(row['id'] == own for row in current(TIER if kind == 'tier' else PRIOR))
                agent = direct(kind, a, 'agent label', value, 'agent')
                assert not agent.startswith('err:'), agent
                assert len(current(TIER if kind == 'tier' else PRIOR)) == 2
                assert retract(kind, a, 'agent') == 'ok'
                rank('api.retract-as', {'ranking': ranking, 'a': a, 'b': None, 'kind': kind, 'voice': 'self'})
                assert retract(kind, a, 'self') == 'ok'  # D0.1: triage's prior reload remains unblocked.
                assert current(TIER if kind == 'tier' else PRIOR) == []
            own = rank('api.pin-as', {'ranking': ranking, 'subject': a, 'pinned': True, 'voice': 'self'})
            assert rank('api.pinned', {'ranking': ranking}) == [a]  # S634-1 AC3 F-SHW-K1, F-API-1
            agent = direct('pin', a, '', 'in', 'agent')
            assert own != agent and len(current(PIN)) == 2
            assert retract('pin', a, 'agent') == 'ok'
            rank('api.retract-as', {'ranking': ranking, 'a': a, 'b': None, 'kind': 'pin', 'voice': 'self'})
            assert rank('api.pinned', {'ranking': ranking}) == []
            assert retract('pin', a, 'agent', b) == 'err:unexpected_second_entry'
            assert current(PIN) == []
            assert direct('pin', a, '', 'in', 'invalid') == 'err:invalid_voice'
            # F-AGT-2 / F-AGT-6: the original draft call still returns a pending draft.
            draft = rank('api.prefer', {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
            assert any(row['id'] == draft for row in rank('api.pending-drafts', {'ranking': ranking}))
            agent_pin_check(rank, direct, ranking, a, b)
            rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
            attribution_scope_check(rank, mod, attitudes, ranking, a, b, frame, PREFER)
            # S647-1 AC1/AC3/AC4 F-AGT-8: C1 replaces one mod voice and its echo sends one event.
            priors = [{'subject': a, 'per-mille': 800, 'label': 'high', 'source': 'probe'}]
            prefs = [{'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion'},
                     {'a': b, 'b': c, 'choice': 'equal', 'basis': 'opinion'}]
            bulk = lambda ps, fs: mod('bulk', {'ranking': ranking, 'priors': ps, 'preferences': fs})
            before_events = mod('changed-count', {})
            first_bulk = bulk(priors, prefs)
            assert first_bulk == '2|0|1', first_bulk
            read = mod('read-bulk', {'ranking': ranking})
            assert f'{a}|800|high|probe' in read, read
            assert f'{a}|{b}|a|opinion' in read and 'ranking-governor' not in read, read
            events = mod('changed-count', {})
            assert events == before_events + 1, (before_events, events)
            assert bulk(priors, prefs) == '0|0|3'
            assert mod('changed-count', {}) == events
            # S647-1 AC2 F-AGT-8: validation refuses the whole set before pair creation.
            bad = [dict(prefs[0], choice='sideways')]
            assert bulk(priors, bad) == 'err:invalid_preference'
            assert mod('read-bulk', {'ranking': ranking}) == read
            # S647 r1 P1.4/P1.5: reject before creating a new pair subject.
            pair_count = len(current(PREFER))
            assert bulk([], [{'a': d, 'b': e, 'choice': 'sideways', 'basis': 'opinion'}]) == 'err:invalid_preference'
            assert bulk([{'subject': d, 'per-mille': 500, 'label': 'middle', 'source': 'x' * 4100}],
                        [{'a': d, 'b': e, 'choice': 'a', 'basis': 'opinion'}]) == 'err:value_too_large'
            assert len(current(PREFER)) == pair_count
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS,
                                        'writes': [kind for kind in KINDS if kind != PREFER]})
            assert bulk([], [{'a': d, 'b': e, 'choice': 'a', 'basis': 'opinion'}]) == 'err:not_granted'
            assert len(current(PREFER)) == pair_count
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            # A missing prior write grant permits preferences alone and keeps the
            # governor's distinct voice; an incoming prior still fails.
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS,
                                        'writes': [kind for kind in KINDS if kind != PRIOR]})
            assert bulk([], [{'a': a, 'b': b, 'choice': 'b', 'basis': 'opinion'}]) == '1|1|0'
            assert bulk(priors, []) == 'err:not_granted'
            assert second_mod in {row['id'] for row in current(PREFER)}
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            assert bulk([], []) == '0|2|0'
            assert second_mod in {row['id'] for row in current(PREFER)}
            assert mod('read-bulk', {'ranking': ranking}) == ';'
            assert rank('api.agent-set', {'ranking': ranking}, expect_error=True) == 'page_voice_unavailable'
            assert bulk(priors, []) == '1|0|0'
            rank('api.choose-prior', {'ranking': ranking, 'prior': 'tiers'})
            assert f'{a}|800|high|probe' in mod('read-bulk', {'ranking': ranking})
            assert bulk([], []) == '0|1|0'
            rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
            assert mod('read-bulk', {'ranking': ranking}) == ';'
            print('S627 C3 live direct statement, replacement, retraction and legacy draft contract passed')
        finally:
            if preview is not None:
                subprocess.run(['watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer')], check=True, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    main()
