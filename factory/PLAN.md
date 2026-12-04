# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S341 ranking upkeep: S337 polish (#66)
Sketched 2026-12-04 09:25 UTC by Deputy Rock. Builder Codex (rule 3), reviewer Claude. Upkeep lane: exempt from the size rule. Issue: #66 (all *polish*).
1. The S337 page tests check what they claim: the CSS rule reader strips comments and the this-or-that body wraps long words without widening the card; the kind filter of the retract link, the selected ranking's space on board and prior links, and the three-author scroll hint each have a test that fails when that behaviour is removed (#66 P2.1 to P2.4).
2. At 375 px the inspection's "Retract on Attitudes" link is in view without sideways scrolling, its accessible name says "preference" (not "prefer"), and the Inspection card's text points to the per-row links (#66 P2.6 to P2.8).
3. An unplaced entry's chip reads "you: unplaced" (or has no chip), and a long single-word entry title stays inside its this-or-that button at 375 px (#66 P2.9, P2.10).
4. A refresh no longer makes one inspect call per entry when the page can do with fewer, without any change to C3 (#66 P2.5); if it cannot, the PR says why in one line and the issue keeps that item.
- Touches: ui-src/ (page, styles, tests), ui/ (rebuilt). No logic or WIT change; every record other mods import stays as on main.
- PR body: 'Fixes #66' only if every item is done, else 'Refs #66' with the items left.
- `deputy compares` the inspection, tier board and this-or-that card at 375 and 1280 against main (S337 shots).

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
