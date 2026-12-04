# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S327 ranking: a ladder you can read and act on (places move, rows open, retract here, the criterion on the card, dark scheme)
Sketched 2026-12-04 03:05 UTC by Deputy Scissors. Builder Codex (rule 3), reviewer Claude. Issues: #38, #40, #41, #42, #37 (ui-parity; S301 era: the build team closes any one already fixed on main with the commit that fixed it).
1. #38: when a preference changes the order, the ladder's rows move to their new places with a visible motion and show how far they moved (up n / down n); under reduced motion they jump with no animation. F-SHW-K1. Fixes #38.
2. #40: clicking or pressing Enter on a ladder row opens that entry's body and the preferences behind its place. F-SHW-K1. Fixes #40.
3. #41: an author retracts their own preference, tier or stated prior from the page, beside each one, and the order forgets it. F-PRF-3. Fixes #41.
4. #42: the this-or-that card asks the criterion ("Which is higher on <criterion>?") and can show each entry's body. Fixes #42.
5. #37: the page follows the attitudes kit's dark scheme and reduced motion like attitudes main (kit copy equal to attitudes main). Fixes #37.
- Touches: ui-src/ (page, tests), ui/ (rebuilt), logic only where retract needs a call the page lacks. Interfaces: C3 and every record other mods import stay as on main (triage imports them); a new call is additive.
- Leaves out: #39 per-author columns (F-SHW-K3), #43 (needs a spec rule), F-AGT-2/6 (#58, Later).
- `deputy compares` the ladder (before and after a preference), an opened row and the card at 375 and 1280, light and dark, against the ranking demos named in the issues.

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
