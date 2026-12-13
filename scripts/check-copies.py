#!/usr/bin/env python3
"""Check pinned attitudes aggregate and UI kit copies (TECHNICAL 1 and 6)."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
AGG = ROOT / 'logic/src/attitudes_agg/mod.rs'
EXPECTED_AGG = 'b6bdcd408ea7d53b6387d45fe404c495a5396bbe'
KIT = ROOT / 'ui-src/src/kit'
EXPECTED_S249_WIT = 'afcca3c952c83e26f2828f8b987abaf04f3820a5'
EXPECTED_S249_AGENT_WIT = '4209ec3c4104f519b20a16250e7875c83d365bfc'  # agentic-harness b74b19b
EXPECTED_S249_DEPS = {
    'watane-host/host.wit': 'b0ba400c5aac2c0b8a983ff55eb25e39838b65b5',
    'attitudes/attitudes.wit': 'dbf69dcd8304cdddf499701801943d479072d8c8',
    'attitudes/world.wit': 'd38e02b6a363796de48e6e32c8b5d3a87738c904',
}
EXPECTED_KIT = {
    'fonts/Geist.woff2': '8f01e7630ba2f88ffa1acd90d69f67efb5bd3092',
    'fonts/Geist-OFL.txt': '61f6f4b7853081236aec6407f2dd3c7170997f84',
    'fonts/SpaceMono-Regular.woff2': '44de035ad80f9563e0638cfea928bced88e1710d',
    'fonts/SpaceMono-Bold.woff2': 'fcb9b937e21a8bc2e1ccfbdbd2f7286f657995d6',
    'fonts/SpaceMono-OFL.txt': 'a72b0a7845bec3214559673ffeba60c816a21841',
    'index.tsx': '93d7c758ad9845ddfc99154f6bc591e75624acc8',
    'tokens.css': 'f598f24e5cfd28e5fab5df25e458acd7d4c8b4d2',
}


def blob(data: bytes) -> str:
    return subprocess.check_output(['git', 'hash-object', '--stdin'], input=data, text=False).decode().strip()


def check_importer_dependencies() -> None:
    deps = ROOT / 'tests/fixtures/consumer/wit/deps'
    actual = {str(path.relative_to(deps)) for dependency in ('watane-host', 'attitudes')
              for path in (deps / dependency).rglob('*.wit')}
    if actual != EXPECTED_S249_DEPS.keys():
        raise SystemExit('C3 importer dependency WIT copy set differs from pinned keys')
    for name, expected in EXPECTED_S249_DEPS.items():
        path = deps / name
        if not path.is_file() or blob(path.read_bytes()) != expected:
            raise SystemExit(f'C3 importer dependency WIT copy differs from pinned blob: {name}')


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
    agent = ROOT / 'tests/fixtures/consumer/wit/deps/agent/world.wit'
    if blob(agent.read_bytes()) != EXPECTED_S249_AGENT_WIT:
        raise SystemExit('C3 importer agent WIT copy differs from the pinned agent contract')
    check_importer_dependencies()
    # The governor is a caller of today's C3 (S276): its copy is wit/world.wit itself.
    governor = ROOT / 'tests/fixtures/governor/wit/deps/ranking/world.wit'
    if governor.read_bytes() != (ROOT / 'wit/world.wit').read_bytes():
        raise SystemExit('C3 governor WIT copy differs from wit/world.wit')
    print('aggregate, UI kit and C3 importer copies match pinned sources')


if __name__ == '__main__':
    main()
