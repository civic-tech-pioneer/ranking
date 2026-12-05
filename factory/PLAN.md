# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S395 ranking: shared kit back in sync, S337 polish (upkeep lane; #66)
Sketched 2026-12-05 11:55 UTC by Deputy Rock. Builder Codex (rule 3: S393 Codex, S394 Claude; the kit sync is a guard), reviewer Claude. Upkeep: exempt from the size rule; no spec-check (no requirement changes). Protects: guard (1), polish (2, 3).
1. guard: ranking's copy of the shared UI kit matches attitudes main (attitudes S387, 4e2ba24c, changed it at 08:23 UTC), so the kit check and the gate pass on main and on the next PR.
2. polish: the S337 tests check what they say: comments stripped before the CSS rule match, the kind filter in retractForItem, the selected ranking's space in board and prior links, the many-authors scroll hint (#66 P2.1 to P2.4).
3. polish: the page reads right at 375 px: the retract link in view without sideways scroll, "preference" in the aria label, the Inspection card points to the per-row links, an unplaced entry's chip says so, a long title wraps in its this-or-that button (#66 P2.6 to P2.10).
- Touches: ui-src/src (kit copy, App, styles, tests), ui/ (built). Interfaces: none change. Leaves out #66 P2.5 (the Entry subject, a C3 change: Door C, later). PR: Refs #66 (P2.5 stays open), or move P2.5 to its own issue and Fixes #66.
- `deputy compares` the ranking page at 375 and 1280 px against main.


## Done

## Deputy decisions
- S378 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S327 (Scissors, 2026-12-04): outcome 3 (#41, retract from the page) is cut. attitudes main has no retract control and no attitude link target (attitudes#85, which also covers F-APP-4). Building retract here through a C1 delegation would relax attitudes' voice check, so that choice stays with the human. Undo: the follow-up slice once attitudes#85 lands.

- 2026-12-03 (Deputy Rock, S318 r1): accepted risk: pair names after a page reload, and pairs the page never offered, stay "pair N"; the limit already in design/TECHNICAL.md (`inspection` carries no title; S280). Outcome 3 narrowed to within a session. undo: the title slice.

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers
- 2026-12-05 ~08:45 UTC (via the sync session; the human cleared all gates as recommended): outside agents' own voice: (a) drafts only now; the deputy drafts the VISION step 4 reword ("own voice and judge service come later") as a proposal, the human vetoes.

## Waiting on the human

- **Proposed VISION edit (own voice, the human's answer (a), 2026-12-05; veto to stop it):** step 4 "The toolset" becomes: "The interface as an MCP toolset, so a person's coding agent ranks as drafts that the person confirms. An agent ranking in its own voice and a judge service outside the space's roles come later." Applied with the spec-change skill at the next ranking sketch unless vetoed.

## Friction

- 2026-12-03 (Deputy Rock): 3rd time spec-trace.sh misreads ids (S314 P1.4 and S318 F1.2: it counts its own help comment "F-SHW-K1 to K3" as evidence; S315 F1.1: ids joined by _ in test names). Proposed to the human as a plugin fix.
- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
