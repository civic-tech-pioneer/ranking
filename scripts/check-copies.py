#!/usr/bin/env python3
"""Check pinned attitudes aggregate and UI kit copies (TECHNICAL 1 and 6)."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
AGG = ROOT / 'logic/src/attitudes_agg/mod.rs'
EXPECTED_AGG = 'b6bdcd408ea7d53b6387d45fe404c495a5396bbe'
KIT = ROOT / 'ui-src/src/kit'
EXPECTED_S249_WIT = 'afcca3c952c83e26f2828f8b987abaf04f3820a5'
EXPECTED_KIT = {
    'fonts/inter-400.woff2': 'f15b025d666269fb07daf0263e54231481e4289c',
    'fonts/inter-500.woff2': '54f0a595dd3c76344a980109e7517ed42416de93',
    'fonts/inter-600.woff2': 'd1897949fda5c7fc5f04622df43a3fcba5b89d84',
    'fonts/inter-OFL.txt': '40589daa9de8bc96606292ea0be712ff0f0626eb',
    'fonts/space-grotesk-600.woff2': '33253f63a27646cef2e395fe60ea687dbc5d3088',
    'fonts/space-grotesk-OFL.txt': '046fc66490024a7a8b928e2485f12349e522c936',
    'index.tsx': '6b20e75a59de92f651f67b7d9a5a1b069d6ef14c',
    'tokens.css': '587de1d0d201e7b919167312696939a6af8019e4',
}


def blob(data: bytes) -> str:
    return subprocess.check_output(['git', 'hash-object', '--stdin'], input=data, text=False).decode().strip()


def main() -> None:
    lines = AGG.read_bytes().split(b'\n', 2)
    if len(lines) != 3 or EXPECTED_AGG.encode() not in lines[1]:
        raise SystemExit('aggregate source header differs from pin')
    if blob(lines[0] + b'\n' + lines[2]) != EXPECTED_AGG:
        raise SystemExit('aggregate source differs from pinned attitudes blob')
    for name, expected in EXPECTED_KIT.items():
        path = KIT / name
        if not path.is_file() or blob(path.read_bytes()) != expected:
            raise SystemExit(f'UI kit differs from pinned attitudes blob: {name}')
    # The importer is S249's caller: its copy stays S249's contract, so the gate proves that C3
    # grows additively (S271, TECHNICAL 6). New callers build against wit/world.wit.
    fixture = ROOT / 'tests/fixtures/consumer/wit/deps/ranking/world.wit'
    if blob(fixture.read_bytes()) != EXPECTED_S249_WIT:
        raise SystemExit('C3 importer WIT copy differs from the pinned S249 contract')
    # The governor is a caller of today's C3 (S276): its copy is wit/world.wit itself.
    governor = ROOT / 'tests/fixtures/governor/wit/deps/ranking/world.wit'
    if governor.read_bytes() != (ROOT / 'wit/world.wit').read_bytes():
        raise SystemExit('C3 governor WIT copy differs from wit/world.wit')
    print('aggregate, UI kit and C3 importer copies match pinned sources')


if __name__ == '__main__':
    main()
