"""S627 C3 contract against the pinned S626 provider (TECHNICAL 6, 10)."""
import json
from pathlib import Path
import subprocess
import tempfile
import role_e2e as r
from regress_S627_agent_pin_agents_lens import check as agent_pin_check
from adv_s627_inspect_attribution_cap import check as attribution_cap_check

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
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {
            'ranking': str(tmp / 'ranking'), 'attitudes': str(tmp / 'attitudes')}}))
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
            direct = lambda kind, subject, other, value, voice: mod('direct', {'ranking': ranking, 'kind': kind,
                'a': subject, 'b': other, 'value': value, 'voice': voice})
            retract = lambda kind, subject, voice: mod('retract-direct', {'ranking': ranking, 'kind': kind,
                'subject': subject, 'voice': voice})
            # F-AGT-7 / F-PRF-3: the page and another mod both state, replace and retract without drafts.
            person = rank('api.prefer-as', {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'voice': 'self'})
            assert current(PREFER)[0]['id'] == person
            assert rank('api.pending-drafts', {'ranking': ranking}) == []
            agent = direct('prefer', a, b, 'b', 'agent')
            assert not agent.startswith('err:'), agent
            assert len(current(PREFER)) == 2, current(PREFER)
            inspected = rank('api.inspect', {'ranking': ranking, 'target': pair, 'lens': LENS})
            assert any(row['id'] == agent and 'agent' in row['source'] for row in inspected), inspected
            assert direct('prefer', a, b, 'equal', 'agent') != agent
            assert len(current(PREFER)) == 2
            assert retract('prefer', pair, 'agent') == 'ok'
            assert len(current(PREFER)) == 1
            rank('api.retract-as', {'ranking': ranking, 'subject': pair, 'kind': 'prefer', 'voice': 'self'})
            assert current(PREFER) == []
            through_mod = direct('prefer', a, b, 'a', 'self')
            assert not through_mod.startswith('err:'), through_mod
            inspected = rank('api.inspect', {'ranking': ranking, 'target': pair, 'lens': LENS})
            assert any(row['id'] == through_mod and row['source'].startswith('You, through ') for row in inspected), inspected
            assert retract('prefer', pair, 'self') == 'ok'
            assert current(PREFER) == []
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
                rank('api.retract-as', {'ranking': ranking, 'subject': a, 'kind': kind, 'voice': 'self'})
                assert current(TIER if kind == 'tier' else PRIOR) == []
            own = rank('api.pin-as', {'ranking': ranking, 'subject': a, 'pinned': True, 'voice': 'self'})
            agent = direct('pin', a, '', 'in', 'agent')
            assert own != agent and len(current(PIN)) == 2
            assert retract('pin', a, 'agent') == 'ok'
            rank('api.retract-as', {'ranking': ranking, 'subject': a, 'kind': 'pin', 'voice': 'self'})
            assert current(PIN) == []
            assert direct('pin', a, '', 'in', 'invalid') == 'err:invalid_voice'
            # F-AGT-2 / F-AGT-6: the original draft call still returns a pending draft.
            draft = rank('api.prefer', {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
            assert any(row['id'] == draft for row in rank('api.pending-drafts', {'ranking': ranking}))
            agent_pin_check(rank, direct, ranking, a, b)
            rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
            attribution_cap_check(rank, mod, ranking, a)
            print('S627 C3 live direct statement, replacement, retraction and legacy draft contract passed')
        finally:
            if preview is not None:
                subprocess.run(['watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer')], check=True, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    main()
