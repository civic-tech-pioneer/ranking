"""F1.1: more than 1024 drafts cannot hide a person's current statement on any inspect target."""
import json
from pathlib import Path
import subprocess
import tempfile
import role_e2e as r

SPACE = 's627-direct'
LENS = {'voices': [], 'basis': 'both', 'weights': []}
KINDS = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']


def check(rank, mod, ranking, a):
    mine = rank('api.prior-as', {'ranking': ranking, 'subject': a, 'per-mille': 800,
        'label': 'mine', 'source': 'page', 'voice': 'self'})
    for n in range(1025):
        draft = mod('direct', {'ranking': ranking, 'kind': 'draft-prior', 'a': a,
            'b': f'spam {n}', 'value': '1', 'voice': 'self'})
        assert not str(draft).startswith('err:'), draft
    for target in (a, 'self', ranking):
        rows = rank('api.inspect', {'ranking': ranking, 'target': target, 'lens': LENS})
        assert any(row['id'] == mine for row in rows), (target, len(rows))


def main():
    with tempfile.TemporaryDirectory(prefix='s627-adv-', dir=r.ROOT.parent) as directory:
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
            rank = lambda name, args: r.page(preview, 'ranking', name, args)
            attitudes = lambda name, args: r.page(preview, 'attitudes', name, args)
            mod = lambda name, args: r.mcp(preview, name, args)
            rank('api.list', {'space': SPACE})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            frame = {'title': 'Attribution cap', 'criterion': 'First', 'open': True, 'top-k': 2,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            ranking = rank('api.open-ranking', {'space': SPACE, 'frame': frame})
            a = rank('api.create-entry', {'ranking': ranking, 'title': 'A', 'body': '', 'link': ''})
            rank('api.create-entry', {'ranking': ranking, 'title': 'B', 'body': '', 'link': ''})
            rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
            check(rank, mod, ranking, a)
        finally:
            if preview is not None:
                subprocess.run(['watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer')], check=True, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    main()
