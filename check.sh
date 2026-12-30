#!/bin/sh
# check.sh: this repository's whole gate, runnable by anyone from a clone with plain cargo, npm and
# watane-dev; the factory's gate calls it too (factory/config.toml). It checks what exists and skips
# the rest, so it passes on a repository that has only its specs.
set -eu
cd "$(dirname "$0")"
step() { echo "== $*"; "$@"; }
[ -f .claude/factory/check-docs.sh ] && step sh .claude/factory/check-docs.sh
if [ -f logic/Cargo.toml ]; then
  step python3 scripts/check-identity-literals.py
  step python3 -m unittest discover -s scripts -p test_check_identity_literals.py
  step python3 scripts/check-copies.py
  step python3 -m unittest discover -s scripts -p test_check_copies.py
  step python3 -m unittest discover -s tests -p test_role_e2e.py
  step cargo +nightly fmt --manifest-path logic/Cargo.toml --check  # nightly: rustfmt.toml options
  step cargo clippy --manifest-path logic/Cargo.toml --all-targets -- -D warnings
  if command -v cargo-deny >/dev/null; then
    step cargo deny --manifest-path logic/Cargo.toml check bans licenses sources
  else echo "== cargo-deny not installed: skipped"; fi
fi
if [ -f wit/world.wit ]; then
  [ "$(watane-dev --version)" = "watane-dev 0.2.0" ] || { echo "check.sh: needs watane-dev 0.2.0" >&2; exit 1; }
  rm -rf ui-src/node_modules  # watane-dev rejects npm executable symlinks
  WATANE_HOME=$(mktemp -d); export WATANE_HOME; trap 'rm -rf "$WATANE_HOME"' EXIT  # never the real home
  step watane-dev doctor --json
  step watane-dev test --json
  step watane-dev test --json --dir tests/fixtures/consumer
  step watane-dev test --json --dir tests/fixtures/direct-consumer
  step watane-dev test --json --dir tests/fixtures/governor
  step python3 tests/c1_sp_contract.py
  step python3 tests/s627_direct_e2e.py
  step python3 tests/importer_e2e.py
  step python3 tests/prior_e2e.py
  step python3 tests/govern_e2e.py
  step python3 tests/role_e2e.py
  # The role-turn regression reuses its preview for the 40-entry add budget.
  step python3 tests/regress_S544_role_turn_concurrent_add.py
  step python3 tests/demo_e2e.py
  step python3 tests/toolset_e2e.py
fi
if [ -f ui-src/package.json ]; then
  export npm_config_cache="${npm_config_cache:-/tmp/ranking-npm-cache}"
  ( cd ui-src && step npm ci && step npm run typecheck && step npm test && step npm run build )
  step git diff --exit-code -- ui  # the built page is committed: a stale ui/ fails
fi
echo "check.sh: ok"
