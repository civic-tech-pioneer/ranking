"""S378 red: order-version must move whenever the order an agent reads changes (F-API-1, TECHNICAL MCP toolset).

S379 (#81 P2.2): `toolset_e2e.py` runs these checks on its own server; run alone, this file serves one.
"""
import role_e2e as r
from toolset_e2e import served, tool

SPACE = 's378-regress'
TIER = f'{r.IDENTITY}#ranking.tier'
PRIOR = f'{r.IDENTITY}#ranking.prior'


def confirm(preview, space, draft):
    r.page(preview, 'attitudes', 'owner.confirm', {'space': space,
        'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})


def check_all(preview, space=SPACE):
    """Each change to what `order` returns moves `order-version`; fails with every miss."""
    failures = []
    lens = {'voices': [], 'basis': 'both', 'weights': []}
    tool(preview, 'list', {'space': space})
    kinds = r.KINDS + [TIER, PRIOR]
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
    stated = tool(preview, 'prior', {'ranking': ranking, 'subject': c, 'per-mille': 900, 'label': 'due',
        'source': 'cal', 'mode': 'draft'})
    entry_c = next(row['subject'] for row in tool(preview, 'pending-drafts', {'ranking': ranking})
                   if row['id'] == stated)
    check('confirmed_prior', lambda: confirm(preview, space, stated))
    check('retracted_prior', lambda: r.page(preview, 'attitudes', 'api.retract', {  # S379 #81 P2.2
        'space': space, 'subject': entry_c, 'kind': PRIOR, 'voice': 'self'}))
    assert not failures, '\n'.join(failures)
    print('S378 regress: order-version moves with membership, tiers, stated priors and their retraction')


def main():
    with served() as preview:
        check_all(preview)


if __name__ == '__main__':
    main()
