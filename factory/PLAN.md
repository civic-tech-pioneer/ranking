# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S643: ranking says "not saved" where you pressed, and asks half as much of the host (#185, #186)
Main line: gaps in F-SHW-K1, F-AGT-7 and F-API-1 found in use of S635. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs only on outcome 4 (what a ranking shows when a grant is missing).
Story: Merlijn compares two items on his phone while the disk is full. Under the pair he reads that it was not saved; he does not have to scroll up to find out.

Outcomes:
1. A refused pin, comparison, tier or prior says so beside the control that was used, in view at 375 and 1280 px; a stored one whose view could not refresh says "Saved; the view could not refresh.", once. The top alert is for what has no control of its own (#185 P3.5, P3.6, P3.7).
2. One action reads the ranking once: a change event that the action's own read already covers asks for nothing more, and no change by someone else is ever missed (P3.1, P2.4). The kept test of S635 counts at most 16 calls per action at 40 entries.
3. No action shows a bare error code (P3.2). While an action runs, Pin says so and does not look pressable; the row's status line never contradicts the notice (P2.3, P2.5).
4. Choosing a prior that ranking may not read in this space is refused with the link to Attitudes. An earlier choice that lost its grant falls back to no prior, with one line that says so; the ranking stays readable (#186).
5. The other points of #185.

- Design (`deputy compares`; the page as it is, no new layout). Who: a person with one thumb. The refusal stands where "Counted." would, in the page's alert style. Works at 375 px and by keyboard; focus stays on the control.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `design/TECHNICAL.md`. Not `tests/role_e2e.py`: S641 changes it.
- Constraints: C3 stays as it is for its callers. For outcome 2 say in TECHNICAL how the page knows that an event is covered; a clock or a count of events is not enough. The rule for Retract and the pin notice of S634 and S635 stays. Leaves out: any change in triage or attitudes.
- PR body: `Fixes #185`, `Fixes #186`; `Refs` with what is open for one fixed in part.


### S641: ranking's tests use the repaired agent mock (#176)
Upkeep, outside the cap: `main` fails about every second run on this one test. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary does not run: a test pin, no boundary. One line and its proof; nothing else goes along.
Outcome: `tests/role_e2e.py` pins `MOCK_COMMIT = '1b0843a34f35e7d85a48fede5907d140e78e5060'` (civic-tech-pioneer/agentic-harness#395: two role turns that end together are both kept). `tests/regress_S544_role_turn_concurrent_add.py` is unchanged and passes twenty times in a row; every other test that uses the mock passes, and any other place that names the old commit follows.
- Touches: `tests/role_e2e.py` and where the old commit is named. Not `logic/`, `ui-src/` or `wit/`.
- PR body: `Fixes #176`, with the counts of the twenty runs before and after.


## Deputy decisions
- 2026-12-27 (Deputy Scissors) S635 merged on r3 approve (r1 6/5, r2 2/8, r3 0/9; adversary HELD; user-sim ACCEPTED at r3). The build's first answer to #176, a link per pair, was taken out again: the cause is the agent mock (agentic-harness#395), so this slice says Refs #176 and main can still fail on that one test until ranking pins the fixed mock. `next-pairs-excluding` leaves named items out of pairs, cover and top; both calls give at most 100 pairs. Accepted R1.1, R1.2. Undo: cheap.
- 2026-12-27 (Deputy Scissors) S634 merged on r4 approve (r1 3/10, r2 1/8, r3 1/9, r4 0/8; adversary BREACHED r1 (1), HELD r2, not run after). The r4 user-sim REJECTED (1) rests only on RA4.1, accepted: at 1280 px a second press on Pin 1.2 s or more later can undo the pin; main did so at any gap. r3 ruled at the cause: Retract takes no press until one second after the action settled. Leftovers #182. Undo: cheap.
- 2026-12-26 (Deputy Scissors) S627 merged on r3 approve (r1 3/9, r2 2/7, r3 0/5; adversary BREACHED r1 (2) and r2 (1), HELD r3; user-sim REJECTED r1 (2) and r2 (1), ACCEPTED r3). r2 was called stalled: one narrow round with two named fixes. `retract-as` takes the two entries for a preference; `attributions` answers only for what the empty-lens inspection or pending drafts show. Accepted R1.1 (TECHNICAL 10). The gate failed once on #176 (HTTP 409 on one of two parallel role turns), green on the rerun. Leftovers #174, #175, #177. Undo: cheap.
- 2026-12-26 (Deputy Scissors) S627: consent for another mod's prior is the participant's approval, and only when they created the ranking; several agents' priors combine as tiers do; an agent's pin shapes only the agents' order, since F-PF-2 gives pins to a person; ranking names the calling mod from the host, not from an argument. Undo: cheap (each is one rule in the prior or pin code).
- 2026-12-21 (Deputy Scissors, rung 1) S617 r1: F1.1 ruled documents only, no FUNCTIONAL change (F-API-1 promises a mod its own worklist and the attitudes behind an entry or pair, not the person's self queue); R1.1 accepted as the TECHNICAL 10 item 1 known limit. Undo: gate the self rows themselves (red test adv_s617_self_read_bypass in the r1 review).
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
- 2026-12-21 ~18:20 UTC, D002 (asked by Deputy Rock): "I don't need an agent to ask questions. We established the rules for relative prioritization. This seems unnecessary". Neither option: triage does not show ranking's review questions; S619 closed unmerged (#168); S617's refusal stays. Open: whether F-PF-4 (built S605) stays on ranking's own page (asked).
- 2026-12-05 ~08:45 UTC (via the sync session; the human cleared all gates as recommended): outside agents' own voice: (a) drafts only now; the deputy drafts the VISION step 4 reword ("own voice and judge service come later") as a proposal, the human vetoes.

## Waiting on the human


- **Proposed VISION edit (own voice, the human's answer (a), 2026-12-05; veto to stop it):** step 4 "The toolset" becomes: "The interface as an MCP toolset, so a person's coding agent ranks as drafts that the person confirms. An agent ranking in its own voice and a judge service outside the space's roles come later." Applied with the spec-change skill at the next ranking sketch unless vetoed.

## Friction

- 2026-12-03 (Deputy Rock): 3rd time spec-trace.sh misreads ids (S314 P1.4 and S318 F1.2: it counts its own help comment "F-SHW-K1 to K3" as evidence; S315 F1.1: ids joined by _ in test names). Proposed to the human as a plugin fix.
- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
