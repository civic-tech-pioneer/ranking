#!/usr/bin/env python3
"""Check pinned attitudes aggregate and UI kit copies (TECHNICAL 1 and 6)."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
AGG = ROOT / 'logic/src/attitudes_agg/mod.rs'
EXPECTED_AGG = 'b6bdcd408ea7d53b6387d45fe404c495a5396bbe'
KIT = ROOT / 'ui-src/src/kit'
EXPECTED_S534_WIT = '732bd42bb89f85cb5201f70c06f82464c5bf4055'
EXPECTED_S499_AGENT_WIT = '6ec8c2e747b237ad4e3b58e11d18b8262945507f'  # C1-async agent WIT
# Attitudes API and world WIT copies match attitudes main at c7d575e7.
EXPECTED_S499_DEPS = {
    'watane-host/host.wit': 'db65b49a509f99d47b74c67620224d61cace7c32',
    'attitudes/attitudes.wit': '417ec07edaa936422c881626da065676d404f57e',
    'attitudes/world.wit': 'c3250b62e75d8d3032116e99e0f76eb34d36881b',
    'wasi-random/random.wit': '0b9a55fc09a62af130771b08814cb2378918d9b2',
    'ranking/world.wit': EXPECTED_S534_WIT,
    'agent/world.wit': EXPECTED_S499_AGENT_WIT,
}
# The current provider's API copy is from attitudes S654 on main (ccbbdcf8).
# The importer fixture above remains pinned to the published 0.2.0 ABI.
EXPECTED_CURRENT_DEPS = EXPECTED_S499_DEPS | {
    'attitudes/attitudes.wit': 'bde4431509b9a11acaeeda60e6aa44c1bfa1e039',
    'attitudes/world.wit': 'c7d5c00988a2803f4e98f7a0274e08815c764913',
}
EXPECTED_KIT = {
    'fonts/Geist.woff2': '8f01e7630ba2f88ffa1acd90d69f67efb5bd3092',
    'fonts/Geist-OFL.txt': '61f6f4b7853081236aec6407f2dd3c7170997f84',
    'fonts/SpaceMono-Regular.woff2': '44de035ad80f9563e0638cfea928bced88e1710d',
    'fonts/SpaceMono-Bold.woff2': 'fcb9b937e21a8bc2e1ccfbdbd2f7286f657995d6',
    'fonts/SpaceMono-OFL.txt': 'a72b0a7845bec3214559673ffeba60c816a21841',
    'index.tsx': '1e6b20c8ce07f82fed715de5a1d064a787cb3fc3',
    'tokens.css': 'f598f24e5cfd28e5fab5df25e458acd7d4c8b4d2',
}


def blob(data: bytes) -> str:
    return subprocess.check_output(['git', 'hash-object', '--stdin'], input=data, text=False).decode().strip()


def check_importer_dependencies() -> None:
    deps = ROOT / 'tests/fixtures/consumer/wit/deps'
    actual = {path.relative_to(deps).as_posix() for path in deps.rglob('*.wit')}
    if actual != EXPECTED_S499_DEPS.keys():
        added = sorted(actual - EXPECTED_S499_DEPS.keys())
        missing = sorted(EXPECTED_S499_DEPS.keys() - actual)
        raise SystemExit(f'Cr-async importer dependency WIT copy set differs: added {added}; missing {missing}')
    for name, expected in EXPECTED_S499_DEPS.items():
        path = deps / name
        if not path.is_file() or blob(path.read_bytes()) != expected:
            raise SystemExit(f'Cr-async importer dependency WIT copy differs from pinned blob: {name}')


def check_attitudes_wit_copies() -> None:
    for root in ('wit/deps', 'tests/fixtures/governor/wit/deps'):
        for name, expected in EXPECTED_CURRENT_DEPS.items():
            if name == 'ranking/world.wit':
                continue
            path = ROOT / root / name
            if not path.is_file() or blob(path.read_bytes()) != expected:
                raise SystemExit(f'Vendored WIT copy differs from pinned blob: {path}')


def check_governor_wit_copy() -> None:
    governor = ROOT / 'tests/fixtures/governor/wit/deps/ranking/world.wit'
    if governor.read_bytes() != (ROOT / 'wit/world.wit').read_bytes():
        raise SystemExit('C3 governor WIT copy differs from wit/world.wit')


def check_direct_consumer_wit_copy() -> None:
    deps = ROOT / 'tests/fixtures/direct-consumer/wit/deps'
    for name in ('attitudes/attitudes.wit', 'attitudes/world.wit', 'wasi-random/random.wit', 'watane-host/host.wit'):
        if blob((deps / name).read_bytes()) != EXPECTED_CURRENT_DEPS[name]:
            raise SystemExit(f'C3 direct consumer WIT copy differs from pinned blob: {name}')
    if (deps / 'ranking/world.wit').read_bytes() != (ROOT / 'wit/world.wit').read_bytes():
        raise SystemExit('C3 direct consumer WIT copy differs from wit/world.wit')
    if (deps / 'ranking-governor/world.wit').read_bytes() != (ROOT / 'tests/fixtures/governor/wit/world.wit').read_bytes():
        raise SystemExit('C3 second-mod consumer WIT copy differs from governor WIT')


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
    # The importer now exercises Cr-async and C1-async; its full WIT dependency closure is pinned.
    check_importer_dependencies()
    check_attitudes_wit_copies()
    # The governor is a caller of today's C3 (S276): its copy is wit/world.wit itself.
    check_governor_wit_copy()
    check_direct_consumer_wit_copy()
    print('aggregate, UI kit and Cr-async importer copies match pinned sources')


if __name__ == '__main__':
    main()
