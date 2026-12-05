# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S379 ranking upkeep: #81 and #66 (upkeep lane)
Sketched 2026-12-05 04:36 UTC by Deputy Paper. Builder Claude (rule 3: S377 Claude, S378 Codex), reviewer Codex. Upkeep: no spec-check (wording items only touch design/TECHNICAL.md's toolset section, which S378 r2 checked).
Outcomes are each issue's check:
1. #81 (core): TECHNICAL names confirmed tiers and stated priors of the chosen kind in what order-version covers; `order_version` reads the index once; `ranking_mark` has a doc comment; the regress test's follow-ups from P2.2 are done; order-version still moves on remove, add, confirmed tier and confirmed/retracted stated prior (tests/regress_S378_version.py stays green).
2. #66 P2.1 to P2.4, P2.6 to P2.10 (polish): each item's test or fix as the issue states; each new test shown red under the mutation the item names. P2.5 (one `api.inspect` per entry) stays open: it needs the entry subject on C3's `Entry`.
- Touches: ranking only: `logic/src/lib.rs`, `tests/`, `design/TECHNICAL.md`, `ui-src/` (App.tsx, styles.css, tests), `ui/` (rebuilt). Interfaces: none change.
- PR body: `Fixes #81`; `#66` stays open with P2.5 only (say so in a comment on it).
- `deputy compares` the Inspection card, pair buttons and place chips at 375 and 1280 against main.

## Done

## Deputy decisions
- S378 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S327 (Scissors, 2026-12-04): outcome 3 (#41, retract from the page) is cut. attitudes main has no retract control and no attitude link target (attitudes#85, which also covers F-APP-4). Building retract here through a C1 delegation would relax attitudes' voice check, so that choice stays with the human. Undo: the follow-up slice once attitudes#85 lands.

- 2026-12-03 (Deputy Rock, S318 r1): accepted risk: pair names after a page reload, and pairs the page never offered, stay "pair N"; the limit already in design/TECHNICAL.md (`inspection` carries no title; S280). Outcome 3 narrowed to within a session. undo: the title slice.

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human
- Ahead (needed by the judge-service half of ranking step 4, after S378): an outside agent stating attitudes **in its own voice** (a caller signature or delegation that C1 checks; attitudes Q2). Today C1 stamps the capability mod, so S378 builds a drafts-only toolset. Options: (a) keep drafts only and reword the VISION step to say the own voice and judge service come later; (b) design checked delegation in attitudes first (Door C/H, touches C1). Recommendation: (a) now, (b) as an attitudes design slice when a story needs a judge service. Vision wording is yours to approve.

## Friction

- 2026-12-03 (Deputy Rock): 3rd time spec-trace.sh misreads ids (S314 P1.4 and S318 F1.2: it counts its own help comment "F-SHW-K1 to K3" as evidence; S315 F1.1: ids joined by _ in test names). Proposed to the human as a plugin fix.
- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
