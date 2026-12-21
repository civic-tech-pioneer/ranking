# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S617: ranking upkeep: no caller reads a person's review through "self", and the core follow-ups of S594 and S599 (#158, #148, #152; polish #153-#155, #159-#164)
Sketched 2026-12-21 ~06:45 UTC by Deputy Scissors. Upkeep lane (ranking's last three slices, S594, S599, S605, were main line; its last upkeep was S571). Builder Codex, reviewer Claude. Adversary runs: #158 is a read-authorization fix (design/TECHNICAL.md section 10 item 1, this project's boundary). Exempt from the size rule (upkeep). Guards and core first, then polish in the files no other slice touches.
1. logic `next-pairs` and `inspect` decide `taker`/`target: "self"` from `caller::who()`, never from the request: a mod calling ranking's `api` cannot read another person's review questions or statements by sending "self"; the page and the person's own toolset still read their own (#158; TECHNICAL 10 item 1; an adversary test is the check).
2. The handler's mapping from C1 read results to `SpaceRead` is one pure function with tests: a transient storage failure on a TIER or PRIOR read never advances the changed-spaces marker (#148 P2.1); #148 P2.2 to P2.4 as the issue says.
3. F-PF-1's equal-move tie-break no longer depends on where earlier drags sit: `regress_s599_ninth_drag_shifted_ten_keeps_crossed_entries` runs un-ignored and passes, within the 100-entry host bound; if that is not reachable within the step budget, the PR says why and the issue keeps the known limit (#152, `Refs`).
4. Polish where cheap, each closed by `Fixes` or left open with `Refs` and a comment: #160 (People first in an older space says it needs re-approval instead of showing the previous lens's ladder), #161, #163 (page), #153, #154, #155, #159, #162, #164 (tests and TECHNICAL records).
5. The core and people-first suites, the C3 contract tests and the end-to-end pin run stay green; no C3 shape change (callers link and behave as before).
- Touches: `logic/` (C3 handler, people-first order), `app/` (people-first lens notice, worklist link names, inspect rows), `tests/`, `design/TECHNICAL.md` (sections 4, 9, 10 records only).
- Interfaces: none changed. C-pf-rank (dogfood-triage ledger) unchanged; triage T3 reads it as is.
- Constraints: fakes only (scripted attitudes and watane-dev); no ranking version bump unless a WIT change is unavoidable (it should not be). Runs beside triage S616 and attitudes S608: no shared file.
- Design: #160, #161 and #163 change a page's words only; no new layout. `deputy compares` the inspect rows and the lens notice at 375 and 1280 px against S605's merged page.

## Deputy decisions
- 2026-12-21 (Deputy Scissors) S617 sketched as ranking upkeep without its own spec-check: each item is a reviewer finding against design/TECHNICAL.md as it stands; no interface change. Undo: cheap.
- 2026-12-20 (Deputy Rock, S605 merge): merged on r4 approve with user-sim REJECTED (1) on a pin row's short-id label, graded polish P4.1 (#161): outcome 3's words hold and main labels tier and prior rows the same way. Cut at r3 (stalled on blind-pair labels): the P2.5 label fallback was removed; unfetched pairs keep short ids (R2.2). Accepted R2.2, R3.1 and the r4 neutral-wording risk (#164). Design: the 375 px Pin row compared with S301-ladder-light-375 from the CSS (Pin on the title line, figures below), not from a rendered slice screenshot. Undo: #161 restores entry labels for entry-level kinds.
- 2026-12-20 (Deputy Scissors, rung 1) S605: r1 F1.1 widened the slice to ranking logic (C3 `inspect` lists current pins; C3's shape unchanged, the read K1a meant to provide). R1.1 and r2 R2.1 fixed with the cheap rule (blind privacy for every unanswered non-relation pair). Accepted R2.2 (ladder inspection may show other authors' choices, as short ids, on queued pairs beyond those fetched; same class as R1.1, weak). R1.2 to ranking#158. r2 "stalled" call answered with one narrow round (F2.1 named fix). Undo: ranking#158; a requirement hiding non-self rows on pairs without a self statement.
- 2026-12-20 (Deputy Paper, rung 1) S599 r3 (stalled, cut at round 3): F3.1 option (b): F-PF-1's equal-move tie-break (D2.1) is best-effort within the step budget, recorded in TECHNICAL 4; the shifted-ten test regress_s599_ninth_drag_shifted_ten_keeps_crossed_entries stays #[ignore]d as the known limit (ranking#152). R3.1 (time above 100 entries) accepted beside R2.2. Undo: a ranking slice that makes the tie-break position-independent (upkeep issue at merge).
- 2026-12-19 (Deputy Rock, rung 1) S599 r2 (approve, user-sim REJECTED 1): not merged over the rejection; one more answer: D2.1 a new drag never sinks entries earlier drags crossed when an equal-move order keeps them; P2.2 tie score counts only violated edges; R2.1 fixed (pins lens-filtered). R2.2 (fixed_places cost above 100 entries) and R2.3 (who counts as a person differs per path, under R1.2) accepted. Undo: cheap.
- 2026-12-19 (Deputy Rock, rung 1) S599 r1: F1.1/P1.1 fewest moves is exact only within a fixed deterministic step budget; past it a deterministic order that keeps every relation and pin (narrows C-pf-rank, recorded in TECHNICAL 4); must hold to 100 entries within host limits. D1.1 (b): on ties the statement's winner moves up. R1.1 fixed, not accepted (relations from lens-filtered prefs). Undo: cheap.
- 2026-12-19 (Deputy Scissors) S594 sketched from ready ledger part without its own spec-check (the decompose consults read the handler and its TECHNICAL section; contract C1-SP as built by attitudes#212). Undo: cheap.
- 2026-12-16 (Deputy Scissors) S571 r1: accepted R1.1: import cost grows linearly with data stored across spaces (~3.3 s per triage-sized space, past the 60 s import ceiling at ~18 spaces); the stack-level limit of section 8, waiting on attitudes#199. #138 stays open. Undo: a ranking-local fix (#136 P2.2) or attitudes#199 first.
- 2026-12-16 (Deputy Scissors) S571 sketched as ranking upkeep without a spec-check. Undo: cheap.
- 2026-12-15 (Deputy Rock) S544 sketched as ranking upkeep without a spec-check. Undo: cheap.
- 2026-12-14 (Deputy Paper) S513 merged on r2 approve (r1 1/3, r2 0/0). Accepted R2.1 (stale alert when a second event joins a failing refresh; rare race, nothing lost) for the merge; its two-line fix is #124 rather than a spec line. Sketched without own spec-check.
- 2026-12-13 (Deputy Scissors) S504 sketched without its own spec-check: upkeep, each item a reviewer finding against TECHNICAL as it stands; no interface changes shape. Undo: run spec-check on design/ before round 1.
- 2026-12-13 (Deputy Rock) S499: F0.1 (deputy, before review: Cr-async shape after watane-mods#53) fixed. r1 R1 (a dropped role-turn leaves attitudes' claim to its TTL; cause below ranking, routed attitudes#132), R2 (parallel turns name their pair), R3 (ranking-index read-modify-write across awaits) accepted; merged on user-sim REJECTED resting on R1 alone. P1.7: drop ranking's own scripted fixture. Polish and known-limit lines -> #113. Undo: #113, attitudes#132.
- 2026-12-05 Paper, S395: merged on approve with user-sim REJECTED (1): its one finding P1.1 (a long unbroken title widens the 375 px Top card) was already on main and the slice changes no page (ui/ byte-identical); polish, ranking#86. Deputy compare: no page change, passes.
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
