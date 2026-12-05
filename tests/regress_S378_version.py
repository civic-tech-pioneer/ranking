"""S378 red: order-version must move whenever the order an agent reads changes (F-API-1, TECHNICAL MCP toolset)."""
import json
from pathlib import Path
import tempfile
import role_e2e as r
from toolset_e2e import tool


def confirm(preview, space, draft):
    r.page(preview, 'attitudes', 'owner.confirm', {'space': space,
        'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})


def main():
    with tempfile.TemporaryDirectory(prefix='s378-regress-') as directory:
        tmp = Path(directory)
        preview = None
        r.command('git', 'clone', '--quiet', '--depth', '1', '--branch', 'main', r.ATTITUDES_REPO,
                  str(tmp / 'source-attitudes'))
        r.command('git', 'clone', '--quiet', '--depth', '1', r.MOCK_REPO, str(tmp / 'source-agent'))
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        failures = []
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'ranking')).splitlines()[-1])['result']
            space = 's378-regress'
            lens = {'voices': [], 'basis': 'both', 'weights': []}
            tool(preview, 'list', {'space': space})
            kinds = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']
            r.page(preview, 'attitudes', 'owner.approve', {'space': space, 'identity': r.IDENTITY,
                'reads': kinds, 'writes': kinds})
            frame = {'title': 'Chores', 'criterion': 'Urgency', 'open': True, 'top-k': 3,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            ranking = tool(preview, 'open-ranking', {'space': space, 'frame': frame})
            a = tool(preview, 'create-entry', {'ranking': ranking, 'title': 'A', 'body': '', 'link': ''})
            b = tool(preview, 'create-entry', {'ranking': ranking, 'title': 'B', 'body': '', 'link': ''})
            c = tool(preview, 'create-entry', {'ranking': ranking, 'title': 'C', 'body': '', 'link': ''})
            confirm(preview, space, tool(preview, 'prefer', {'ranking': ranking, 'a': a, 'b': b,
                'choice': 'a', 'basis': 'opinion', 'mode': 'draft'}))

            def check(what, change):
                version = tool(preview, 'order-version', {'ranking': ranking})
                order = tool(preview, 'order', {'ranking': ranking, 'lens': lens})
                change()
                after = tool(preview, 'order', {'ranking': ranking, 'lens': lens})
                assert after != order, f'{what}: the order did not change'
                if tool(preview, 'order-version', {'ranking': ranking}) == version:
                    failures.append(f'regress_S378_version_misses_{what}: order changed {order} -> {after}, version stayed')

            check('removed_entry', lambda: tool(preview, 'remove', {'ranking': ranking, 'subjects': [a]}))
            check('added_entry', lambda: tool(preview, 'add', {'ranking': ranking, 'subjects': [a]}))
            tool(preview, 'choose-prior', {'ranking': ranking, 'prior': 'tiers'})
            check('confirmed_tier', lambda: confirm(preview, space, tool(preview, 'tier', {
                'ranking': ranking, 'subject': c, 'tier': 'A', 'mode': 'draft'})))
            tool(preview, 'choose-prior', {'ranking': ranking, 'prior': 'stated'})
            check('confirmed_prior', lambda: confirm(preview, space, tool(preview, 'prior', {
                'ranking': ranking, 'subject': c, 'per-mille': 900, 'label': 'due', 'source': 'cal', 'mode': 'draft'})))
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))
        assert not failures, '\n'.join(failures)
        print('S378 regress: order-version moves with membership, tiers and stated priors')


if __name__ == '__main__':
    main()
