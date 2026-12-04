# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S337 ranking: retract your own preference, tier or prior from the page (link to Attitudes), plus S330 polish
Sketched 2026-12-04 07:00 UTC by Deputy Scissors. Builder Codex (rule 3: S334 and S336 are Claude), reviewer Claude. Issues: #41 (unblocked by attitudes S329, PR attitudes#87), #63 (upkeep). Smaller than the size rule: a parity follow-up that the S327 cut left waiting, joined with the open upkeep of the same page.
1. Each of your own preferences, tiers and stated priors on the page (the inspection and the tier board) has a labelled retract link that opens the Attitudes page on that attitude: `?space=<space>&subject=<subject-id>&kind=<kind>` (attitudes design/TECHNICAL.md, the owner-page link line), where it is scrolled to and highlighted with its Retract in reach. After the retract there, the order forgets it, live (F-PRF-3). Rows of other voices have no such link. Fixes #41.
2. #63: a long author label shows its full text on hover; at 1280 px with 3+ authors a scroll hint shows; unplaced entries are not numbered; the heading reads as a sentence. Fixes #63. P2.3 (no line back for an entry the left author does not place) is a design question: leave it, say so in the PR.
3. At 375 px a body URL on the this-or-that card wraps without breaking a word mid-way (#41 comment).
- Touches: ui-src/ (page, tests), ui/ (rebuilt). No logic/ or wit/ change. Interfaces: uses the Attitudes owner-page link as on attitudes main; changes none.
- Constraints: the retract itself happens on the Attitudes page (C1 owner calls are page-only, attitudes TECHNICAL 7); this page never retracts in a person's name. Test the link's query against the attitudes link line, and the live update after a retract on the real programs (watane-dev serve with attitudes).
- `deputy compares` the inspection and tier board with the links at 375 and 1280, light and dark, against the tiering and triage demos named in #41.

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
