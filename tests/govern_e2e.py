"""Another mod opens and governs a ranking through C3 on real attitudes (F-API-1, TECHNICAL 6)."""
import json
from pathlib import Path
import tempfile
import role_e2e as r

SPACE = 's276-govern-check'
KINDS = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']
LENS = {'voices': [], 'basis': 'both', 'weights': []}
REFUSED = 'err:creator_page_only'


def probe(preview, name, args):
    """The governor's probes answer a plain string: a value, `ok`, or `err:<code>`."""
    request = r.urllib.request.Request(preview['mcp']['url'], json.dumps({
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': 'ranking-governor_probe_' + name, 'arguments': args}
    }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                         'Content-Type': 'application/json'})
    result = json.load(r.urllib.request.urlopen(request))
    assert 'error' not in result and not result['result'].get('isError'), result
    text = result['result']['content'][0]['text']
    return json.loads(text) if text.startswith('"') else text


def main():
    with tempfile.TemporaryDirectory(prefix='s276-govern-') as directory:
        tmp = Path(directory)
        preview = None
        r.command('git', 'clone', '--quiet', '--depth', '1', '--branch', 'main', r.ATTITUDES_REPO,
                  str(tmp / 'source-attitudes'))
        r.command('git', 'clone', '--quiet', '--depth', '1', r.MOCK_REPO, str(tmp / 'source-agent'))
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/governor', tmp / 'governor')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'governor/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'governor')).splitlines()[-1])['result']
            page = lambda name, args, **kw: r.page(preview, 'ranking', name, args, **kw)
            attitudes = lambda name, args: r.page(preview, 'attitudes', name, args)
            gov = lambda name, args: probe(preview, name, args)
            board = {'space': SPACE, 'title': 'Board', 'criterion': 'Do first', 'open': False}

            # Outcome 1: before the participant approves ranking's kinds, C1 refuses the mod as it
            # refuses the page: no new hole.
            refused = gov('open', board)
            assert refused.startswith('err:'), refused
            page_frame = {'title': 'Films', 'criterion': 'Better made', 'open': False, 'top-k': 0,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            assert 'err:' + page('api.open-ranking', {'space': SPACE, 'frame': page_frame}, expect_error=True) == refused
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})

            # Outcome 1: the mod opens a closed ranking and governs it as the page would.
            ranking = gov('open', board)
            assert not ranking.startswith('err:'), ranking
            x = gov('entry', {'ranking': ranking, 'title': 'Bug X'})
            y = gov('entry', {'ranking': ranking, 'title': 'Bug Y'})
            z = gov('entry', {'ranking': ranking, 'title': 'Bug Z'})
            assert not any(e.startswith('err:') for e in (x, y, z)), (x, y, z)
            assert gov('remove', {'ranking': ranking, 'subject': z}) == 'ok'
            assert [e['subject'] for e in page('api.entries', {'ranking': ranking})] == [x, y] or \
                {e['subject'] for e in page('api.entries', {'ranking': ranking})} == {x, y}
            assert gov('choose', {'ranking': ranking, 'prior': 'stated'}) == 'ok'
            assert page('api.chosen-prior', {'ranking': ranking}) == 'stated'
            listed = next(row for row in page('api.list', {'space': SPACE}) if row['id'] == ranking)
            assert listed['creator'] == 'self' and listed['frame']['open'] is False, listed

            # Outcome 1: the participant's confirmed prior, drafted by the mod, counts under stated.
            confirm = lambda *ids: attitudes('owner.confirm', {'space': SPACE,
                'decisions': [{'id': i, 'action': 'confirm', 'value': None} for i in ids]})
            draft = gov('state-prior', {'ranking': ranking, 'subject': y, 'per-mille': 900,
                'label': 'rating: 9 of 10', 'source': 'rating scores@1'})
            assert not draft.startswith('err:'), draft
            confirm(draft)
            order = [row['subject'] for row in page('api.order', {'ranking': ranking, 'lens': LENS})]
            assert order[0] == y, order

            # Outcome 2: opening again with the same space and frame returns the same ranking.
            assert gov('open', board) == ranking
            assert gov('open', dict(board, criterion='Do later')) != ranking

            # Outcome 1: another caller does not govern a ranking it did not open.
            theirs = page('api.open-ranking', {'space': SPACE, 'frame': page_frame})
            assert gov('choose', {'ranking': theirs, 'prior': 'tiers'}) == REFUSED
            assert gov('reframe', {'ranking': theirs, 'title': 'Mine', 'criterion': 'Now', 'open': True}) == REFUSED
            assert gov('archive', {'ranking': theirs}) == REFUSED
            assert gov('entry', {'ranking': theirs, 'title': 'Sneaked in'}) == REFUSED
            assert page('api.chosen-prior', {'ranking': theirs}) == 'none'
            page('api.archive', {'ranking': ranking})  # the page governs every ranking

            # Outcome 1: the mod sets the frame and archives its own.
            mine = gov('open', dict(board, title='Second board'))
            assert gov('reframe', {'ranking': mine, 'title': 'Second board', 'criterion': 'Do first', 'open': True}) == 'ok'
            assert next(row for row in page('api.list', {'space': SPACE}) if row['id'] == mine)['frame']['open'] is True
            assert gov('archive', {'ranking': mine}) == 'ok'
            assert all(row['id'] not in (ranking, mine) for row in page('api.list', {'space': SPACE}))
            print('ranking govern e2e: refusal before approval, a mod opens, governs and archives its ranking, '
                  'idempotent open, a stated prior counts once confirmed, no governing of another\'s ranking passed')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'governor'))


if __name__ == '__main__':
    main()
