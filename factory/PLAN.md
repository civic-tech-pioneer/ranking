# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S276: ranking: another mod opens and governs a ranking (F-API-1), plus core upkeep
Sketched 2026-12-02 05:45 UTC by Deputy Rock. Fix that unblocks triage S275 (exempt from the size rule), plus the upkeep lane. Builder claude (rule 3: S274 codex, S275 codex), reviewer codex, with a Claude user-sim routine beside the Codex review (Codex's env has no cargo). spec-check: none needed (the code is brought to F-API-1; no spec text changes except what the fix shows missing).
Why: triage S275 BLOCKED (triage#5, 0f8a256): `open-ranking`, `set-frame`, `archive`, `choose-prior` (and `add`, `remove`, `create-entry` on a closed ranking) call `require_page()` and return `creator_page_only` to any mod (logic/src/lib.rs:916). That breaks F-API-1 ("Another mod or an agent does through the interface everything the page does: list, open, govern and archive rankings ...") and ledger demand D5 (triage: open-ranking with stated priors, idempotent per board) under C3, whose consumer is triage.
Outcomes (user-sim on the real programs: watane-dev, attitudes main, a fixture mod as the caller):
1. A fixture mod granted through attitudes (declare and approve, C1 F-SAF-1) opens a ranking, adds entries, chooses the stated prior, sets the frame and archives it; one not granted gets the existing refusal, no new hole. The creator is the participant (`self`), as from the page (TECHNICAL 2, `ranking.prior` row), so the participant's confirmed priors count under `stated`.
2. Opening twice with the same space and frame from the same caller returns the same ranking (D5, idempotent per board).
3. Core issues, each its own check: #21 (entries with no signal ranked at score 0), #14 (order-changed mark depends on attitude order), #11 (inspect hides pending assessment drafts); then #10, #9, #6 if time allows; polish (#7, #8, #12, #13, #17 to #20, #22) only where cheap. PR body: `Fixes #n` per fixed issue.
Order: push outcomes 1 and 2 with their contract tests first, as their own commits on slice/S276: triage S275 builds against that branch beside you.
Constraints: no C3 record or signature changes (S249's WIT copy still links); preferences stay drafts for outside callers (TECHNICAL 6, unchanged); write any newly needed rule into design/TECHNICAL.md with the spec-change skill.
Touches: ranking `logic/src/lib.rs`, its tests, `ui-src/` for page issues, `design/TECHNICAL.md`. No other ranking slice is in flight.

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
