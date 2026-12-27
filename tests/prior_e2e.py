"""Tiers, stated priors and fusion through C3 on real attitudes, by an S249-era importer (TECHNICAL 4, 6)."""
import json
from pathlib import Path
import tempfile
import role_e2e as r

SPACE = 's271-prior-check'
KINDS = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']
TIER, PRIOR = KINDS[-2], KINDS[-1]
LENS = {'voices': [], 'basis': 'both', 'weights': []}


def state_prior(preview, args):
    """The consumer's probe answers a plain string: the draft id or `err:<code>`."""
    request = r.urllib.request.Request(preview['mcp']['url'], json.dumps({
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': 'ranking-consumer_probe_state-prior', 'arguments': args}
    }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                         'Content-Type': 'application/json'})
    result = json.load(r.urllib.request.urlopen(request, timeout=r.HTTP_TIMEOUT))
    assert 'error' not in result and not result['result'].get('isError'), result
    text = result['result']['content'][0]['text']
    return json.loads(text) if text.startswith('"') else text


def main():
    with tempfile.TemporaryDirectory(prefix='s271-prior-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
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
            page = lambda name, args, **kw: r.page(preview, 'ranking', name, args, **kw)
            attitudes = lambda name, args: r.page(preview, 'attitudes', name, args)
            # F2.1: inspection works in an older space without a ranking.pin grant.
            no_pin_space = 's605-inspect-no-pin'
            page('api.list', {'space': no_pin_space})
            attitudes('owner.approve', {'space': no_pin_space, 'identity': r.IDENTITY,
                'reads': r.KINDS[:-1], 'writes': r.KINDS[:-1]})
            no_pin_frame = {'title': 'No pin grant', 'criterion': 'Useful', 'open': True, 'top-k': 2,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            no_pin_ranking = page('api.open-ranking', {'space': no_pin_space, 'frame': no_pin_frame})
            no_pin_item = page('api.create-entry', {'ranking': no_pin_ranking,
                'title': 'Alpha', 'body': '', 'link': ''})
            # S643-1 AC1 / F-RNK-4, F-API-1: refuse an unreadable prior before storing it.
            assert page('api.choose-prior', {'ranking': no_pin_ranking, 'prior': 'tiers'},
                        expect_error=True) == 'not_granted'
            assert page('api.chosen-prior', {'ranking': no_pin_ranking}) == 'none'
            assert isinstance(page('api.order', {'ranking': no_pin_ranking, 'lens': LENS}), list)
            for target in ('self', no_pin_ranking, no_pin_item):
                rows = page('api.inspect', {'ranking': no_pin_ranking, 'target': target, 'lens': LENS})
                assert isinstance(rows, list), rows
            confirm = lambda *ids: attitudes('owner.confirm', {'space': SPACE,
                'decisions': [{'id': i, 'action': 'confirm', 'value': None} for i in ids]})
            page('api.list', {'space': SPACE})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            frame = {'title': 'Which bug first', 'criterion': 'Loses more user data', 'open': True, 'top-k': 1,
                'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
            ranking = page('api.open-ranking', {'space': SPACE, 'frame': frame})
            x = page('api.create-entry', {'ranking': ranking, 'title': 'Bug X', 'body': '', 'link': ''})
            y = page('api.create-entry', {'ranking': ranking, 'title': 'Bug Y', 'body': '', 'link': ''})
            first = lambda: [row['subject'] for row in page('api.order', {'ranking': ranking, 'lens': LENS})][0]
            standing = lambda subject: next(row for row in page('api.standings', {'ranking': ranking, 'lens': LENS, 'k': 0})
                                            if row['subject'] == subject)
            confirm(page('api.prefer', {'ranking': ranking, 'a': x, 'b': y, 'choice': 'a', 'basis': 'opinion', 'mode': 'draft'}))
            assert first() == x
            assert page('api.chosen-prior', {'ranking': ranking}) == 'none'
            assert page('api.tier', {'ranking': ranking, 'subject': y, 'tier': 'S', 'mode': 'draft'},
                        expect_error=True) == 'prior_not_tiers'

            # Tiers (outcome 1, 2): the order follows the choice, placing again replaces, retraction forgets.
            page('api.choose-prior', {'ranking': ranking, 'prior': 'tiers'})
            assert page('api.chosen-prior', {'ranking': ranking}) == 'tiers'
            page('api.set-frame', {'ranking': ranking, 'frame': frame})
            assert page('api.chosen-prior', {'ranking': ranking}) == 'tiers', 'set-frame keeps the prior'
            tx = page('api.tier', {'ranking': ranking, 'subject': x, 'tier': 'F', 'mode': 'draft'})
            ty = page('api.tier', {'ranking': ranking, 'subject': y, 'tier': 'S', 'mode': 'draft'})
            assert first() == x, 'an unconfirmed tier counts for nothing'
            pending = {row['id']: row for row in page('api.pending-drafts', {'ranking': ranking})}
            assert {tx, ty} <= set(pending), pending
            entry_y = pending[ty]['subject']
            confirm(tx, ty)
            assert first() == y, 'S over F outweighs one preference'
            assert page('api.top', {'ranking': ranking, 'lens': LENS, 'k': 1})[0]['subject'] == y, 'top-k uses the prior'
            shown = standing(y)
            assert shown['prior-label'] == 'S' and shown['prior-milli'] == 1000, shown
            assert shown['tier-label'] in 'SA' and shown['fused-milli'] > standing(x)['fused-milli'], shown
            assert {'voice': 'self', 'place': 2, 'tier': 'S'} in shown['places'], shown
            confirm(page('api.tier', {'ranking': ranking, 'subject': y, 'tier': 'D', 'mode': 'draft'}))
            tiers = attitudes('api.current', {'space': SPACE, 'kinds': [TIER], 'subjects': [entry_y]})
            assert [row['value'] for row in tiers] == [[ord('D')]], tiers
            assert standing(y)['prior-label'] == 'D'
            attitudes('api.retract', {'space': SPACE, 'subject': entry_y, 'kind': TIER, 'voice': 'self'})
            # F-PRF-3: checked by the assertion below.
            assert standing(y)['prior-milli'] is None, 'retraction forgets the tier'
            assert any(row['subject'] == entry_y for row in page('api.inspect', {'ranking': ranking, 'target': y, 'lens': LENS})) is False

            # Stated priors (outcome 2): a mod submits one only as a draft that names its source.
            page('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
            assert first() == x, 'tiers stop counting under stated priors'
            draft = state_prior(preview, {'ranking': ranking, 'subject': y, 'per-mille': 900,
                'label': 'crash log: 12 reports', 'source': 'crash.log'})
            assert not draft.startswith('err:'), draft
            assert state_prior(preview, {'ranking': ranking, 'subject': y, 'per-mille': 900,
                'label': 'x', 'source': ''}) == 'err:source_required'
            assert first() == x, 'an unconfirmed prior counts for nothing'
            confirm(draft)
            shown = standing(y)
            assert first() == y, shown
            # F-PRF-6: checked by the assertion below.
            assert shown['prior-milli'] == 900 and shown['prior-label'] == 'crash log: 12 reports', shown
            assert shown['prior-source'].endswith(': crash.log') and shown['prior-source'] != 'ranking page', shown
            assert 'consumer' in shown['prior-source'], shown
            inspected = page('api.inspect', {'ranking': ranking, 'target': y, 'lens': LENS})
            assert any(shown['prior-source'] in bytes(row['value']).decode() for row in inspected), inspected

            # Outcome 1: back to none, the comparisons alone order at once.
            page('api.choose-prior', {'ranking': ranking, 'prior': 'none'})
            assert first() == x and standing(y)['prior-milli'] is None
            # S643-1 AC2 / F-RNK-4, F-API-1: an earlier choice does not make the board unreadable.
            page('api.choose-prior', {'ranking': ranking, 'prior': 'tiers'})
            attitudes('owner.approve', {'space': SPACE, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            assert page('api.chosen-prior', {'ranking': ranking}) == 'tiers'
            assert TIER in page('api.view-version', {'ranking': ranking})['unreadable-kinds']
            assert isinstance(page('api.order', {'ranking': ranking, 'lens': LENS}), list)
            assert standing(y)['prior-milli'] is None
            print('ranking prior e2e: tiers, re-tier, retraction, a mod-stated prior with consent, prior none passed')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
