"""S647 user-sim red tests: a mod's read-back agent set must be a set it can send back (TECHNICAL 6, F-AGT-8).
Served host, attitudes + ranking + the direct-consumer and governor fixtures. Run from the ranking checkout:
  python3 tests/regress_S647_agent_set_roundtrip.py
Set S647_ATTITUDES / S647_AGENT to local folders to skip the pinned GitHub clones.
"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import role_e2e as r  # noqa: E402

SPACE = 's647-roundtrip'
KINDS = r.KINDS + [f'{r.IDENTITY}#ranking.tier', f'{r.IDENTITY}#ranking.prior']
FRAME = {'title': 'Round trip', 'criterion': 'First', 'open': True, 'top-k': 2, 'comparer-profiles': [],
         'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], 'archived': False}


def parse(read):
    """Turn the fixture's read-bulk text back into the bulk arguments."""
    assert not read.startswith('err:'), read
    priors_text, prefs_text = read.split(';', 1)
    priors = [dict(zip(('subject', 'per-mille', 'label', 'source'), row.split('|', 3))) for row in priors_text.split(',') if row]
    for prior in priors:
        prior['per-mille'] = int(prior['per-mille'])
    prefs = [dict(zip(('a', 'b', 'choice', 'basis'), row.split('|'))) for row in prefs_text.split(',') if row]
    return priors, prefs


def board(rank, n, title):
    ranking = rank('api.open-ranking', {'space': SPACE, 'frame': dict(FRAME, title=title)})
    rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
    entries = [rank('api.create-entry', {'ranking': ranking, 'title': f'E{i}', 'body': '', 'link': ''}) for i in range(n)]
    return ranking, entries


def regress_S647_resend_read_back_set_is_unchanged(rank, mod):
    ranking, (a, b, c) = board(rank, 3, 'Resend')
    bulk = lambda ps, fs: mod('bulk', {'ranking': ranking, 'priors': ps, 'preferences': fs})
    first = bulk([{'subject': a, 'per-mille': 700, 'label': 'high', 'source': 'triage'}],
                 [{'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion'}])
    assert first == '2|0|0', first
    read = mod('read-bulk', {'ranking': ranking})
    events = mod('changed-count', {})
    again = bulk(*parse(read))
    after = mod('read-bulk', {'ranking': ranking})
    # F-AGT-8 / S647 outcome 4: what agent-set returns, sent back unchanged, is the same set.
    assert again == '0|0|2', f'sent back what agent-set returned: {again}; before {read!r}, after {after!r}'
    assert after == read and mod('changed-count', {}) == events


def regress_S647_read_back_after_remove_is_sendable(rank, mod):
    ranking, (a, b, c) = board(rank, 3, 'Remove')
    bulk = lambda ps, fs: mod('bulk', {'ranking': ranking, 'priors': ps, 'preferences': fs})
    first = bulk([{'subject': c, 'per-mille': 300, 'label': 'low', 'source': 'triage'}],
                 [{'a': a, 'b': b, 'choice': 'a', 'basis': 'opinion'},
                  {'a': b, 'b': c, 'choice': 'b', 'basis': 'opinion'}])
    assert first == '3|0|0', first
    rank('api.remove', {'ranking': ranking, 'subjects': [c]})
    read = mod('read-bulk', {'ranking': ranking})
    again = bulk(*parse(read))
    # S647 outcome 4: the read-back set holds only what the mod may send for this ranking.
    assert not again.startswith('err:'), f'agent-set after removing an entry: {read!r}; sending it back: {again}'


def regress_S647_empty_set_leaves_no_prior_behind(rank, mod):
    ranking, (a, b, c) = board(rank, 3, 'Switch')
    bulk = lambda ps, fs: mod('bulk', {'ranking': ranking, 'priors': ps, 'preferences': fs})
    first = bulk([{'subject': a, 'per-mille': 900, 'label': 'high', 'source': 'triage'}], [])
    assert first == '1|0|0', first
    rank('api.choose-prior', {'ranking': ranking, 'prior': 'tiers'})
    emptied = bulk([], [])
    rank('api.choose-prior', {'ranking': ranking, 'prior': 'stated'})
    read = mod('read-bulk', {'ranking': ranking})
    # S647 outcome 1: a complete (empty) set leaves none of the mod's statements behind.
    assert read == ';', f'emptied on a tiers board ({emptied}); after switching back to stated agent-set is {read!r}'


def main():
    with tempfile.TemporaryDirectory(prefix='s647-roundtrip-', dir=r.ROOT.parent) as directory:
        tmp = Path(directory)
        preview = None
        attitudes_src, agent_src = os.environ.get('S647_ATTITUDES'), os.environ.get('S647_AGENT')
        if not attitudes_src:
            r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
            attitudes_src = tmp / 'source-attitudes'
        if not agent_src:
            r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
            agent_src = tmp / 'source-agent/mock'
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/direct-consumer', tmp / 'consumer')
        r.copy_mod(r.ROOT / 'tests/fixtures/governor', tmp / 'governor')
        r.copy_mod(Path(attitudes_src), tmp / 'attitudes')
        r.copy_mod(Path(agent_src), tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {
            'ranking': str(tmp / 'ranking'), 'ranking-governor': str(tmp / 'governor')}}))
        (tmp / 'governor/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        failures = []
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            rank = lambda name, args: r.page(preview, 'ranking', name, args)
            mod = lambda name, args: r.mcp(preview, name, args)
            rank('api.list', {'space': SPACE})
            r.page(preview, 'attitudes', 'owner.approve', {'space': SPACE, 'identity': r.IDENTITY, 'reads': KINDS, 'writes': KINDS})
            for test in (regress_S647_resend_read_back_set_is_unchanged,
                         regress_S647_read_back_after_remove_is_sendable,
                         regress_S647_empty_set_leaves_no_prior_behind):
                try:
                    test(rank, mod)
                    print(f'PASS {test.__name__}', flush=True)
                except AssertionError as error:
                    failures.append(test.__name__)
                    print(f'FAIL {test.__name__}: {error}', flush=True)
        finally:
            if preview is not None:
                subprocess.run(['watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer')], check=True, stdout=subprocess.DEVNULL)
    if failures:
        sys.exit(f'{len(failures)} failing: {failures}')


if __name__ == '__main__':
    main()
