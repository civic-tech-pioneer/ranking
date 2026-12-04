# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S346 ranking upkeep: what #66 still holds (upkeep lane)
Sketched 2026-12-04 10:50 UTC by Deputy Paper. Builder Codex (rule 3: S344 Codex, S345 Claude), reviewer Claude. Upkeep lane; exempt from the size rule. spec-check: spec-lint only (PASS, warnings only).
Outcomes are each item's check, from #66 (the S337 r2 list and the S341 r1 polish in its comment):
1. Each test the S341 r1 review found unable to fail (P1.1 `.pair-body` wrap, P1.2 the tier and prior links' `kind=`, and the rest it lists) now fails on its mutant.
2. At 375 px the inspection's "Retract on Attitudes" link is in view without sideways scrolling (S337 P2.6).
3. The S337 r2 wording and overflow items the S341 PR body left open are done, or listed with why.
- Touches: ui-src/ + ui/, tests. Interfaces: C3 unchanged; P2.5 (one `api.inspect` per entry) stays open, since removing it needs the entry subject on C3's `Entry`, a change for its own slice.
- `deputy compares` the inspection at 375 and 1280, light and dark, against main.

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
