# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S318 ranking upkeep: ids pinned, S301 polish (upkeep lane)

Sketched 2026-12-03 12:50 UTC by Deputy Scissors. Upkeep lane; exempt from the size rule. Builder codex, reviewer claude. `deputy compares`: the ladder, an opened row, Inspection and Pending drafts, at 375 and 1280 px, against the S301 shots (the page has no other design).
Outcomes (each issue's check):
1. #54 (core): each `design/FUNCTIONAL` id that has behaviour is named by the test that checks it; each with no behaviour behind it is listed in the PR body with why. Fixes #54.
2. #53: a click anywhere on a ladder row, its place number included, opens it. Fixes #53.
3. #50: reopening a ranking keeps the names of known pairs; Pending drafts and inspections never fall back to "pair N". Fixes #50.
4. #48, #49: no table scrolls sideways at 1280 px, and none breaks one letter per line at 375 px (one general `.kit-table-scroll` rule, not local ones). Fixes #48, #49.
5. #51: the duplicate contrast regex and the small P3.10 items are gone. Fixes #51.
Touches: `ui-src/` (App, styles), `ui/` (rebuilt), tests. No interface changes; no other ranking slice in flight.
Constraints: no rule changes; the ids reported as not built come back to the deputy.
spec-check: not run (no spec text changes).

## Done

## Deputy decisions

- 2026-12-03 (Deputy Rock, S318 r1): accepted risk: pair names after a page reload, and pairs the page never offered, stay "pair N"; the limit already in design/TECHNICAL.md (`inspection` carries no title; S280). Outcome 3 narrowed to within a session. undo: the title slice.

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human

## Friction

- 2026-12-03 (Deputy Rock): 3rd time spec-trace.sh misreads ids (S314 P1.4 and S318 F1.2: it counts its own help comment "F-SHW-K1 to K3" as evidence; S315 F1.1: ids joined by _ in test names). Proposed to the human as a plugin fix.
- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
