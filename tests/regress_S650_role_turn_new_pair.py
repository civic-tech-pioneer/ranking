"""S650 regression: a page-driven comparer turn (pair: null) asks a new pair each time (TECHNICAL 6, 10)."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tests'))
import s650_published_e2e as e2e  # noqa: E402
LENS = {'voices': [], 'basis': 'both', 'weights': []}

def check(mode):
    binary = ROOT.parent / '.s648-runner/runner/target/debug/attitudes-release-runner'
    process, ready = e2e.start(binary, mode, [ROOT.parent / 'agentic-harness/mock',
                                             ROOT.parent / '.s648-runner', ROOT])
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking, attitudes, agent = mods['ranking'], mods['attitudes'], mods['agent']
        owner, space = ranking['identity'], f'regress-s650-turn-{mode}'
        e2e.ok(ready, ranking, 'api.list', {'space': space})
        kinds = [f'{owner}#{suffix}' for suffix in e2e.SUFFIXES]
        e2e.ok(ready, attitudes, 'owner.approve',
               {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        frame = {'title': 'Turns', 'criterion': 'Better', 'open': True, 'top-k': 3,
                 'comparer-profiles': ['careful'], 'judge-profiles': [],
                 'judge-voices': [], 'muted-voices': [], 'archived': False}
        board = e2e.ok(ready, ranking, 'api.open-ranking', {'space': space, 'frame': frame})
        for title in ('One', 'Two', 'Three'):
            e2e.ok(ready, ranking, 'api.create-entry',
                   {'ranking': board, 'title': title, 'body': '', 'link': ''})
        voice = e2e.ok(ready, ranking, 'api.role-voice',
                       {'ranking': board, 'role': 'comparer-careful', 'profile': 'careful'})
        for pair in e2e.ok(ready, ranking, 'api.next-pairs',
                           {'ranking': board, 'lens': LENS, 'taker': voice, 'count': 3}):
            subject = e2e.ok(ready, attitudes, 'api.get', {'id': pair['id']})
            refs = [e2e.ok(ready, attitudes, 'api.get', {'id': r}) for r in subject['refs']]
            ask = json.dumps({'type': subject['kind'], 'title': subject['title'],
                              'body': subject['body'], 'refs': [
                                  {'type': r['kind'], 'title': r['title']} for r in refs]},
                             sort_keys=True, separators=(',', ':'))
            e2e.ok(ready, agent, 'script.install',
                   {'profile': 'careful', 'subject': ask, 'failed': False,
                    'answer': json.dumps([{'type': 'text', 'text': '[97]'}])})
        e2e.ok(ready, agent, 'script.allow', {'client': attitudes['identity'], 'profile': 'careful'})
        e2e.ok(ready, attitudes, 'owner.enable-role',
               {'space': space, 'identity': owner, 'name': 'comparer-careful', 'enabled': True})
        # The page's Compare button calls role-turn with pair: null (ui-src/src/App.tsx).
        for _ in range(2):
            e2e.ok(ready, ranking, 'api.role-turn',
                   {'ranking': board, 'role': 'comparer-careful', 'profile': 'careful',
                    'lens': LENS, 'pair': None})
        answered = {row['subject'] for row in
                    e2e.current(ready, attitudes, space, f'{owner}#ranking.prefer')
                    if row['voice'] == voice}
        assert len(answered) == 2, f'{mode}: two turns answered {sorted(answered)}'
        print(f'{mode}: PASS', flush=True)
    finally:
        e2e.stop(process)

if __name__ == '__main__':
    for mode in ('local', 'per-mod'):
        check(mode)
