# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S347 ranking upkeep: the S346 polish (#71 to #74) (upkeep lane)
Sketched 2026-12-04 11:25 UTC by Deputy Scissors. Builder Codex (rule 3: S345 Claude, S346 Codex), reviewer Claude. Upkeep lane; exempt from the size rule. No spec change.
Outcomes are each issue's check:
1. #71: at 375 px, with a chosen prior and a long single-word title, the Tier board and the stated priors keep the page at phone width (no sideways scroll), light and dark; a guard test fails when the wrap rules go.
2. #72: the `.pair-body` test fails when a later `white-space` declaration wins.
3. #73: the `you: unplaced` chip list is pinned exactly.
4. #74: inspecting an agent voice no longer points to a Retract link the card does not show; the subtitle reads "you" for the self target.
- Touches: ui-src/ (App.tsx, styles.css, tests), ui/ (rebuilt). Interfaces: C3 unchanged; #66 P2.5 stays open (needs the entry subject on C3's `Entry`).
- PR body: `Fixes #71` to `#74` for each one done.
- `deputy compares` the Tier board, stated priors and Inspection at 375 and 1280, light and dark, against main.

## Done

## Deputy decisions
- S327 (Scissors, 2026-12-04): outcome 3 (#41, retract from the page) is cut. attitudes main has no retract control and no attitude link target (attitudes#85, which also covers F-APP-4). Building retract here through a C1 delegation would relax attitudes' voice check, so that choice stays with the human. Undo: the follow-up slice once attitudes#85 lands.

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
