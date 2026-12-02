# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S284: ranking's one-click demo runs from its own page (drop the D13 known limit)

Sketched 2026-12-02 by Deputy Scissors. Builder codex, reviewer claude. Collective-stack P15 is done (attitudes S278, #41): C1 `api.replay(space, name, item, value)` lets the capability that made an item replay its recorded cassette into a space with no live attitude, in its own declared roles and kinds, stamped `recorded`. The ledger: "ranking ... drop the D13 known limit once P15 is done".
Outcomes:
1. On ranking's own page, in a space with no live attitude, one click runs the demo: the recorded role voices appear in ranking's view, with no visit to the attitudes page.
2. In a space that holds a live attitude, the button says why it cannot run there and offers the attitudes-page path that still works (the owner marks a demo space).
3. Refusals from attitudes (`not_granted`, role not enabled, live attitude present) show a readable message, not a code.
4. design/TECHNICAL.md drops the D13 / attitudes#31 known-limit paragraph and says how the demo runs; the page tests and a contract test against attitudes main cover the call.
Ranking's leftover polish #33 rides along only where cheap.
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt), `tests/`, `design/`. Interface: consumes C1 `api.replay` (attitudes main); no change to ranking's own interface.
Constraints: no attitudes edits; the cassette format stays C1's replay format.

## Sketched

## Done

## Deputy decisions

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human

## Friction

- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
