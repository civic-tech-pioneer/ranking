# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S280: ranking upkeep (S249, S271, S276 polish)

Sketched 2026-12-02 by Deputy Scissors. Upkeep lane: exempt from the size rule; every open issue is polish. Builder claude, reviewer codex. It runs now so that ranking's page is clear before it adopts the capability demo replay (collective-stack P15, attitudes S278), which drops the D13 known limit.
Issues (each issue's check; `Fixes #n` in the PR body): #30, #29, #28, #27, #26, #25 (S276), #22, #20, #18 (S271), #13, #12, #8, #7 (S249). Close one already fixed on `main` with the commit that fixed it.
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt, never hand-edited), `tests/`, `design/` only for wording. Interfaces: none changed (C1 calls as they are).
Constraints: keep the page's look as S271 left it (Drift for ranking is a later slice); no new capability calls.

## Sketched

## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human

## Friction

- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.
- 2026-12-02 (Deputy Scissors): Codex reviews cannot run the user-sim: the Codex env `watane` has no cargo or watane-dev (S271 r1, r2 INCONCLUSIVE). Each Codex review then needs a Claude user-sim-only round. Fix: install the toolchain in the Codex env setup, or a reviewer rule that the user-sim always runs on Claude.

## Suite time
