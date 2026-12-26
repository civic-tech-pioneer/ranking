"""F1.3: an agent pin moves the order read under the agents lens."""


def check(rank, direct, ranking, a, b):
    assert not direct('prefer', a, b, 'a', 'agent').startswith('err:')
    assert not direct('pin', b, '', 'in', 'agent').startswith('err:')
    agents = {'voices': ['agents'], 'basis': 'both', 'weights': []}
    people_first = {'voices': ['people-first'], 'basis': 'both', 'weights': []}
    assert rank('api.order', {'ranking': ranking, 'lens': people_first})[0]['subject'] == b
    assert rank('api.order', {'ranking': ranking, 'lens': agents})[0]['subject'] == b, 'agents lens ignores the current agent pin'
    unnamed = {'voices': [], 'basis': 'both', 'weights': []}
    assert rank('api.order', {'ranking': ranking, 'lens': unnamed})[0]['subject'] == a, 'unnamed lens counted a pin'
