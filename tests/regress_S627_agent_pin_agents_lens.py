"""F1.3: an agent pin moves the order read under the agents lens."""


def check(rank, direct, ranking, a, b):
    assert not direct('prefer', a, b, 'a', 'agent').startswith('err:')
    pin_id = direct('pin', b, '', 'in', 'agent')
    assert not pin_id.startswith('err:')
    agents = {'voices': ['agents'], 'basis': 'both', 'weights': []}
    people_first = {'voices': ['people-first'], 'basis': 'both', 'weights': []}
    assert rank('api.order', {'ranking': ranking, 'lens': people_first})[0]['subject'] == b
    assert rank('api.order', {'ranking': ranking, 'lens': agents})[0]['subject'] == b, 'agents lens ignores the current agent pin'
    pin_voice = next(row['voice'] for row in rank('api.inspect', {'ranking': ranking, 'target': b, 'lens': agents}) if row['id'] == pin_id)
    one_agent = {'voices': [pin_voice], 'basis': 'both', 'weights': []}
    assert rank('api.order', {'ranking': ranking, 'lens': one_agent})[0]['subject'] == b, 'one-agent lens ignores its current pin'
    unnamed = {'voices': [], 'basis': 'both', 'weights': []}
    assert rank('api.order', {'ranking': ranking, 'lens': unnamed})[0]['subject'] == a, 'unnamed lens counted a pin'
