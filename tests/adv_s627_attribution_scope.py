"""F2.1: C3 attribution exposes only current inspect and pending-draft ids (TECHNICAL 10)."""

LENS = {'voices': [], 'basis': 'both', 'weights': []}
PEOPLE = {'voices': ['people'], 'basis': 'both', 'weights': []}
AGENTS = {'voices': ['agents'], 'basis': 'both', 'weights': []}


def check(rank, mod, attitudes, ranking, a, b, frame, prefer_kind):
    person = rank('api.prefer-as', {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a',
        'basis': 'opinion', 'voice': 'self'})
    governor = mod('direct', {'ranking': ranking, 'kind': 'other-prefer', 'a': a, 'b': b,
        'value': 'b', 'voice': 'self'})
    assert not governor.startswith('err:'), governor
    rank('api.retract-as', {'ranking': ranking, 'a': a, 'b': b, 'kind': 'prefer', 'voice': 'self'})
    agent = mod('direct', {'ranking': ranking, 'kind': 'other-prefer', 'a': a, 'b': b,
        'value': 'a', 'voice': 'agent'})
    assert not agent.startswith('err:'), agent
    current = attitudes('api.current', {'space': 's627-direct', 'kinds': [prefer_kind], 'subjects': None})
    agent_voice = next(row['voice'] for row in current if row['id'] == agent)
    frame['muted-voices'] = [agent_voice]
    rank('api.set-frame', {'ranking': ranking, 'frame': frame})
    visible_pin = rank('api.pin-as', {'ranking': ranking, 'subject': a, 'pinned': True, 'voice': 'self'})
    shown = set()
    for target in (ranking, a, b):
        for lens in (LENS, PEOPLE, AGENTS):
            shown |= {row['id'] for row in rank('api.inspect', {'ranking': ranking, 'target': target, 'lens': lens})}
    pending = rank('api.pending-drafts', {'ranking': ranking})
    shown |= {row['id'] for row in pending}
    encoded = mod('attr', {'ranking': ranking, 'ids': [f'a:{n}' for n in range(1, 200)]})
    assert not encoded.startswith('err:'), encoded
    rows = [part.split('|') for part in encoded.split(';') if part]
    returned = {row[0] for row in rows}
    leaked = {row[0]: row for row in rows if row[0] not in shown}
    assert not leaked, leaked
    assert visible_pin in returned, 'current visible statement lost attribution'
    if pending:
        assert pending[0]['id'] in returned, 'pending draft lost attribution'
    assert person not in returned, "retracted person's id leaked"
    assert agent not in returned, 'muted agent id leaked'
