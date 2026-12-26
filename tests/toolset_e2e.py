"""S378: exercise ranking's real watane MCP tools and participant draft confirmation."""
import json
from contextlib import contextmanager
from pathlib import Path
import tempfile
import urllib.request
import role_e2e as r


def tool(preview, name, args=None, error=False):
    request = urllib.request.Request(preview['mcp']['url'], json.dumps({
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': 'ranking_api_' + name, 'arguments': args or {}}
    }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                         'Content-Type': 'application/json'})
    result = json.load(urllib.request.urlopen(request))['result']
    assert result.get('isError', False) == error, result
    value = result['content'][0]['text']
    if error or value == '':
        return value
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return value


@contextmanager
def served():
    """Serve ranking with attitudes and the mock agent at pinned provider commits."""
    with tempfile.TemporaryDirectory(prefix='s378-toolset-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'ranking')).splitlines()[-1])['result']
            yield preview
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


def main():
    import regress_S378_version  # it imports `tool` from here
    with served() as preview:
        space = 's378-toolset'
        lens = {'voices': [], 'basis': 'both', 'weights': []}
        request = urllib.request.Request(preview['mcp']['url'], json.dumps({
            'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list', 'params': {}
        }).encode(), headers={'Authorization': 'Bearer ' + preview['mcp']['token'],
                              'Content-Type': 'application/json'})
        names = {entry['name'] for entry in json.load(urllib.request.urlopen(request))['result']['tools']}
        assert 'ranking_api_role-turn' in names and 'ranking_api_run-role' not in names
        assert 'ranking_api_complete-role' not in names
        assert tool(preview, 'list', {'space': space}) == []  # F-AGT-6
        r.page(preview, 'attitudes', 'owner.approve', {'space': space, 'identity': r.IDENTITY,
            'reads': r.KINDS, 'writes': r.KINDS})
        frame = {'title': 'Priority', 'criterion': 'Urgency', 'open': True, 'top-k': 1,
            'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}
        ranking = tool(preview, 'open-ranking', {'space': space, 'frame': frame})
        assert tool(preview, 'list', {'space': space})[0]['id'] == ranking
        a = tool(preview, 'create-entry', {'ranking': ranking, 'title': 'A', 'body': '', 'link': ''})
        b = tool(preview, 'create-entry', {'ranking': ranking, 'title': 'B', 'body': '', 'link': ''})
        assert {a, b} == {x['subject'] for x in tool(preview, 'entries', {'ranking': ranking})}
        version = tool(preview, 'order-version', {'ranking': ranking})
        assert version == tool(preview, 'order-version', {'ranking': ranking})
        pairs = tool(preview, 'next-pairs', {'ranking': ranking, 'lens': lens, 'taker': 'self', 'count': 1})
        assert len(pairs) == 1, pairs
        direct_calls = {
            'prefer-as': {'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'voice': 'self'},
            'tier-as': {'ranking': ranking, 'subject': a, 'tier': 'S', 'voice': 'self'},
            'prior-as': {'ranking': ranking, 'subject': a, 'per-mille': 800, 'label': 'high', 'source': 'probe', 'voice': 'self'},
            'pin-as': {'ranking': ranking, 'subject': a, 'pinned': True, 'voice': 'self'},
            'retract-as': {'ranking': ranking, 'a': a, 'b': b, 'kind': 'prefer', 'voice': 'self'},
        }
        for name, args in direct_calls.items():
            assert 'external_voice_unavailable' in tool(preview, name, args, error=True), name
        assert tool(preview, 'pending-drafts', {'ranking': ranking}) == []
        assert version == tool(preview, 'order-version', {'ranking': ranking}), 'decline writes nothing'  # F-AGT-3
        assert 'external_voice_unavailable' in tool(preview, 'prefer', {
            'ranking': ranking, 'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion', 'mode': 'state'}, error=True)
        assert version == tool(preview, 'order-version', {'ranking': ranking})
        assert tool(preview, 'pending-drafts', {'ranking': ranking}) == []
        draft = tool(preview, 'prefer', {'ranking': ranking, 'a': a, 'b': b,
            'choice': 'a', 'basis': 'opinion', 'mode': 'draft'})
        assert any(row['id'] == draft for row in tool(preview, 'pending-drafts', {'ranking': ranking}))  # F-AGT-2
        assert tool(preview, 'order', {'ranking': ranking, 'lens': lens}) == []
        r.page(preview, 'attitudes', 'owner.confirm', {'space': space,
            'decisions': [{'id': draft, 'action': 'confirm', 'value': None}]})
        assert tool(preview, 'order-version', {'ranking': ranking}) != version  # F-API-1
        assert tool(preview, 'order', {'ranking': ranking, 'lens': lens})[0]['subject'] == a
        assert tool(preview, 'top', {'ranking': ranking, 'lens': lens, 'k': 1})[0]['subject'] == a
        assert tool(preview, 'standings', {'ranking': ranking, 'lens': lens, 'k': 1})[0]['certainty']
        before_remove = tool(preview, 'order-version', {'ranking': ranking})
        tool(preview, 'remove', {'ranking': ranking, 'subjects': [a]})
        assert tool(preview, 'order-version', {'ranking': ranking}) != before_remove
        print('S378 MCP toolset: drafts, confirmation, refusal, polling, order/top/pairs passed')
        # S379 (#81 P2.2): the S378 regress checks share this server instead of serving their own.
        regress_S378_version.check_all(preview)


if __name__ == '__main__':
    main()
