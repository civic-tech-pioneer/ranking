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
    shown = set()
    for target in (ranking, a, b):
        for lens in (LENS, PEOPLE, AGENTS):
            shown |= {row['id'] for row in rank('api.inspect', {'ranking': ranking, 'target': target, 'lens': lens})}
    shown |= {row['id'] for row in rank('api.pending-drafts', {'ranking': ranking})}
    encoded = mod('attr', {'ranking': ranking, 'ids': [f'a:{n}' for n in range(1, 200)]})
    assert not encoded.startswith('err:'), encoded
    rows = [part.split('|') for part in encoded.split(';') if part]
    leaked = {row[0]: row for row in rows if row[0] not in shown}
    assert not leaked, leaked
    assert person not in {row[0] for row in rows}, "retracted person's id leaked"
    assert agent not in {row[0] for row in rows}, 'muted agent id leaked'
