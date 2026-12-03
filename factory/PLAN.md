# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S301: the ranking page at parity with the design comparison (builder codex)

Sketched 2026-12-03 02:20 UTC by Deputy Rock. Upkeep and parity lane (the main line waits on the human: ST5 on W1-W4, ST4/ST6 on the Jev key). Builder codex (rule 3: S299 claude, S300 codex), reviewer claude. Precedent: rating S291. spec-check not rerun: ranking's design last changed in S284 (93f1c8d), whose review read it against the code; this slice adds no rule, it builds rules already written (F-SHW-K1, K2, K3).

Story: Fay ranks proposals with her group in dark mode on her phone; she sees the ladder move when a preference changes it, opens any row to see why it stands there, compares her own order with each author's at a glance, and always knows which criterion she is judging. From the feature-by-feature comparison with ComputeNet's backlog-triage, tiering and alignment demos (2026-12-02): issues #37-#40, #42.

Outcomes (a user-sim checks each on the real programs: ranking, attitudes, the agentic-harness mock):
1. The page follows the system theme: the kit copy matches attitudes main (Drift, light and dark), the page's CSS uses only `--kit-*` tokens, both schemes pass the kit's contrast test, and nothing moves under reduced motion (#37; watane F-LOOK-1, F-LOOK-3).
2. When a preference changes the order, ladder rows slide to their new place, a moved row shows how far it moved (up or down by n, in words or a mark, not by colour alone) for about 1.5 s, and rows fade in and out (#38; F-SHW-K1).
3. Clicking a ladder row, or pressing Enter on it, opens that entry's body and link and the inspection of the preferences behind its place (#40).
4. Per author: each author's own order is a column beside the group's, with lines joining the same entry, and it follows the lens (#39; F-SHW-K3).
5. This or that names the criterion at the head of the card; strength, place and other authors stay hidden (F-WRK-3). Polish #33 and #36 are fixed or closed with why.

Touches: ranking only: `ui-src/` (and its kit copy), `ui/` (rebuilt), `tests/`, `design/TECHNICAL.md` (the lines that record the columns and motion as missing), `factory/tasks/`. Interfaces: creates or changes none; `ranking.wit` stays as it is. No other ranking slice is in flight.
Constraints: F-WRK-3 wins over every parity item: the this-or-that card never shows strength, place or another author's choice. Leaves out: #41 (retract from the page: blocked by attitudes#29), #42's entry body on the card (needs a FUNCTIONAL line first; the criterion heading is in), #43 (needs FUNCTIONAL rules). `deputy compares`: the ladder, the per-author columns and the this-or-that card, light and dark, at 1280 and 375 px, against the backlog-triage and alignment demos (screenshots on the PR). Mac-only: none.

## Done

## Deputy decisions

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human

## Friction

- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
