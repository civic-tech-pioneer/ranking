# ranking: where things are, for agents

A capability: an order over subjects from pairwise preferences, tiers and stated priors, by people and agents. Capability first: an interface for pages, other mods and agents, plus a page to manage, inspect and use what it holds. It reads no other capability.

Part of the collective-capabilities stack in the watane-mods collection:
`attitudes` (L1, L2), `rating`, `ranking`, `deliberation` (L3), `triage`,
`slots`, `match` (L4). Siblings are checked out beside this repository
(`../<name>`); the order of work for all of them is
`../attitudes/design/VISION.md`.

## Find the right document

| You need | Read |
|---|---|
| Why, what comes first, non-goals | `design/VISION.md` |
| What it does, journeys | `design/FUNCTIONAL.md` |
| How: kinds, aggregates, interface, open questions | `design/TECHNICAL.md` |
| The foundation's terms and contract | `../attitudes/design/` |
| What the pages look like | the canvas [Collective capabilities: showcase pages](https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm) |
| What is built, what is next | `factory/PLAN.md`; one task's brief: `factory/tasks/<id>.md` |
| How the build process works | `.claude/factory/README.md` |
| watane's own rules | `spec/` in the watane checkout (`../../watane`) |

## How to treat them

- **The chain decides.** `design/VISION.md`, then `design/FUNCTIONAL.md`,
  then `design/TECHNICAL.md`, then code. When two disagree, fix the lower one
  at once, and each file that cites it. A sibling's chain wins over this one
  where it owns the fact (`attitudes` owns the terms and the aggregate
  contract).
- **Open questions** are the `Q<n>` items in `design/TECHNICAL.md`. Those
  that go against a vision or weaken a security check are the human's; a
  slice that depends on one waits for the answer.
- **Contracts:** the three `design/` files and this one. Records: `design/LOG.md`, `design/NOTES.md`.

## Architecture

A watane mod, like the others of the collection: a Rust logic part built to Wasm, a page, and a WIT
world between them. `watane-dev new` and the guide in its template (`AGENTS.md` of a new mod) say
how each part works; the template's rules hold here.

| Path | What | Shipped |
|---|---|---|
| `mod.toml` | name and summary | yes |
| `wit/world.wit` | the contract: the calls and events the mod offers, the providers it imports | yes |
| `logic/` | Rust (edition 2024), `crate-type = ["cdylib"]`, only `Cargo.toml`, `Cargo.lock`, `src/**/*.rs`; crates only from watane-dev's allowlist | yes |
| `tests/*.json` | contract tests, run by `watane-dev test` | yes |
| `ui-src/` | the page's source: SolidJS, TypeScript (strict), Vite, Vitest | no |
| `ui/` | the built page, committed: `npm run build` in `ui-src/` writes it; script files only, no inline script, no CDN | yes |
| `check.sh`, `rust-toolchain.toml`, `rustfmt.toml`, `clippy.toml`, `.cargo/`, `deny.toml` | the guardrails below | no |

Start the logic, the WIT world and the page when the first story needs them, not before.

## Rules

- **The gate is `./check.sh`.** Run it before every push; it is what CI and the factory run. It checks
  what exists: links in the Markdown, nightly rustfmt, clippy with watane's lint set and
  `-D warnings`, `cargo deny`, `watane-dev doctor` and `test`, and the page's typecheck, tests and a
  build that leaves `ui/` unchanged.
- **Lints live in `.cargo/config.toml`**, because watane-dev refuses a `[lints]` table in
  `logic/Cargo.toml`. Never silence one with `#[allow]` without a reason (`#[expect(..., reason = "...")]`).
- **Nothing of the mod runs natively:** no build script, procedural macro, `logic/.cargo/` or toolchain
  file in `logic/`; watane-dev refuses them, because whoever builds or derives the mod would run them.
- **Rust style:** Google Rust style (the `google-rust-style` skill); no `unwrap` outside tests; errors
  are values, and a call that fails returns them in its WIT `result`.
- **Every source file starts with a `//!` line** (`.rs`) or a `/** ... */` line (`.ts`, `.tsx`): what it
  is for, and the `design/TECHNICAL.md` section that owns it.
- **Tests:** unit tests in a `#[cfg(test)] mod tests` beside the code (`logic/` holds no other test
  folder); contract tests in `tests/*.json`; page tests beside their component in `ui-src/`.
- **Slow import regression:** run `python3 tests/regress_S571_import_slope.py` separately from
  `./check.sh`. It populates 16 triage-sized spaces on a served host to measure changed-event
  import-cost growth and runs `ac2_no_hidden_index_conflict` afterward to assert that
  changed-event delivery did not hide an index conflict. `RUSTUP_TOOLCHAIN=1.100.0`
  is required for this probe; unit and contract tests cannot show the full host buildup.
- **Slow changed-space regression:** run `python3 tests/regress_S594_changed_spaces.py`
  separately from `./check.sh`. It checks scoped event cost and order notifications
  against the real C1-SP provider after 16 other spaces have been opened.
- **S650 signed-release and S656 upgrade regressions:** pin the Attitudes runner checkout to
  `RUNNER_COMMIT` in `tests/s650_published_e2e.py` (the merged S654 commit). Follow its
  `runner/README.md` to build the runner and agent mock; build Attitudes, Ranking, governor,
  and direct-consumer with watane-dev 0.2.0 on `PATH`. Run
  `python3 tests/s650_published_e2e.py --runner-src ../.s648-runner` separately from
  `./check.sh`. It checks local, shared and per-mod publishers and requires the published
  host to refuse a temporary `local/ranking` mutant's kind. Run
  `python3 tests/release_upgrade.py --runner-src ../.s648-runner --agent ../agentic-harness/mock --attitudes ../.s648-runner`
  with Playwright's Chromium available. It builds the 0.2.0 mods and consumer, then checks
  the old local and publisher homes after both mod updates. The separate `published` CI job
  runs these checks and `regress_S650_role_turn_new_pair.py` alongside `gate`.
- **Slow attribution-cap regression:** run `python3 tests/adv_s627_inspect_attribution_cap.py`
  separately from `./check.sh`. It confirms inspection still shows a current statement
  after 1025 pending drafts on the real provider; the gate covers the cap and page chunking structurally.
- **Slow notice regressions:** run `node factory/screenshots/regress_S634_notice_view.cjs`,
  `node factory/screenshots/regress_S634_notice_moves.cjs`, and
  `node factory/screenshots/regress_S634_retract_under_pointer.cjs ui`, and
  `node factory/screenshots/regress_S634_last_pair_retract_under_pointer.cjs ui` separately from
  `./check.sh`, with Playwright's Chromium available. They check the notice viewport
  and that a second comparison press cannot land on Retract.
- **Slow S635 pin notice regression:** run
  `node factory/screenshots/regress_S635_pin_notice_beside_pin.cjs ui`.
  It checks 375 and 1280 px with a short and a full row title.
- **Slow S643 control regressions:** run
  `node factory/screenshots/regress_S643_pin_states.cjs ui` and
  `node factory/screenshots/regress_S643_refusal_beside_control.cjs ui`.
  They check pin position and focus in every action state, and comparison lines in view at both widths.
- **Slow S644 browser proofs:** run
  `node factory/screenshots/regress_S644_stable_controls.cjs ui`,
  `node factory/screenshots/regress_S644_pin_notice_lifetime.cjs ui`,
  `node factory/screenshots/regress_S644_comparison_notice_long_titles.cjs ui`,
  `node factory/screenshots/regress_S644_other_write_scroll_jump.cjs ui`,
  `node factory/screenshots/regress_S644_other_write_story.cjs ui`,
  `node factory/screenshots/regress_S644_raise_above_keeps_pin_under_thumb.cjs ui`,
  `node factory/screenshots/regress_S644_raise_above_keeps_tap.cjs ui`,
  `node factory/screenshots/regress_S644_add_remove_above.cjs ui`,
  `node factory/screenshots/regress_S644_pin_reveal_stationary.cjs ui`,
  `node factory/screenshots/regress_S644_pin_reveal_moved.cjs ui`,
  `node factory/screenshots/regress_S644_refresh_call_count.cjs ui`,
  `node factory/screenshots/regress_S644_movement_label_keeps_pin_tappable.cjs ui`,
  `node factory/screenshots/regress_S644_movement_label_clear_of_pin.cjs ui`,
  `node factory/screenshots/regress_S644_movement_label_own_figures.cjs ui`,
  `node factory/screenshots/regress_S644_movement_desktop_pin.cjs ui`, and
  `node factory/screenshots/regress_S644_movement_short_label.cjs ui`.
  They measure stable controls, notices, changed order, additions and removals,
  and Pin reveal at 375 and 1280 px.
- **Slow S635 action cost regression:** run
  `python3 tests/regress_S635_action_cost.py` on a served real host. It checks
  40 entries, one and two active tabs, page calls per action and settling within
  1.5 seconds on the CI runner.
- **The page** reaches its logic only through `watane.call` and `watane.on` (`/watane.js`), and is built
  from the shared UI kit of `../attitudes` once it exists (`../attitudes/design/store/TECHNICAL.md` section 6).
