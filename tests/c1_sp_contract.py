"""Run the real C1-SP provider contract at ranking's pinned attitudes commit."""
import json
from pathlib import Path
import subprocess
import tempfile

import role_e2e as r


def main():
    with tempfile.TemporaryDirectory(prefix='s594-c1-sp-') as directory:
        tmp = Path(directory)
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        attitudes = tmp / 'attitudes'
        (attitudes / '.watane-dev.json').write_text(json.dumps({
            'local_providers': {'agent': str(tmp / 'agent')}}))
        (attitudes / 'tests/fixtures/consumer/.watane-dev.json').write_text(json.dumps({
            'local_providers': {'attitudes': str(attitudes)}}))
        r.command('watane-dev', 'test', '--json', '--dir', str(attitudes))
        subprocess.run(['python3', 'tests/conformance.py'], cwd=attitudes, check=True)
        print(f'C1-SP provider contract and conformance passed at {r.ATTITUDES_COMMIT}')


if __name__ == '__main__':
    main()
