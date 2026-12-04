# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S330 ranking: see where each author disagrees (per-author columns beside the group's order)
Sketched 2026-12-04 04:15 UTC by Deputy Scissors. Builder Codex (rule 3), reviewer Claude. Issue: #39 (F-SHW-K3).
1. Beside the group's ladder, each author whose voice counts under the lens has their own order as a column, with a line joining the same entry across columns, so a disagreement reads as crossing lines. F-SHW-K3. Fixes #39.
2. Changing the lens changes which authors' columns show; an author with no preference yet gets no column and a one-line note.
3. At 375 px the columns scroll sideways inside their panel (the page does not), and the lines stay attached to their entries; with reduced motion nothing animates. Dark scheme as the kit.
- Touches: ui-src/ (page, tests), ui/ (rebuilt); logic only if the page lacks a per-author order read (additive, through C3). Interfaces: every record other mods import stays as on main.
- Leaves out: #41 (waits on attitudes S329), #43 (needs a spec rule), F-AGT-2/6 (#58).
- `deputy compares` the ladder with columns at 375 and 1280, light and dark, against the S327 shots (scratchpad s327/).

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
