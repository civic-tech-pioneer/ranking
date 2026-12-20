# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

### S605: ranking's page shows a person's pins and the people-first order (Initiative part: dogfood-triage / K1b)
Main line (dogfood-triage, DT3). Sketched 2026-12-20 ~10:10 UTC by Deputy Paper. Builder Codex, reviewer Claude. No spec-check of its own: the decompose round 1 consults read the owning sections. Smaller than 1,500 lines: it is the ledger's K1b, the page half of K1a (S599, merged 5ee944a7), which already built the pin, the people-first lens and the disagreement question through C3.
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/dogfood-triage.md. Part, verbatim:
| DT3 | ranking | K1b: strong agent disagreement with a person's relation or pin as a worklist question to that person; the page's ladder and inspect show pins | V6 "Ask the useful question" | K1a | no | ready after K1a | |
Contract C-pf-rank: as in S599 (DONE.md), verbatim in the ledger; unchanged by this slice.

Outcomes:
1. On ranking's page the Voices choice is the shared kit's LensSwitch with "People first" (kit recopied from attitudes main, as rating did in S604); under it the ladder shows the people-first order from C3 and every read the page makes uses that lens (C-pf-rank, C-pf-lens).
2. A person pins an entry from the page and unpins it; the ladder marks each pinned entry, keeps it on top while comparers work, and marks pinned and relation-fixed entries as sure (C-pf-rank).
3. Inspect on an entry lists its pin with author, voice, state and a retract link on Attitudes, like the relations already listed (K1b).
4. When the agents strongly disagree with the person's relation or pin, the page's worklist shows that question to that person only, with the statement and its retract link; it clears on retract or unpin (K1b, C-pf-rank).
5. The page matches the design below in light and dark at 375 and 1280 px; the core and people-first suites stay green.
- Design: ranking's own page as built (screenshots/S301-ladder-*.png, S379-*.png on main) and the attitudes ui-kit (copy-ui-kit.py); a pin mark comes from the kit if it has one, else one small mark beside the entry's place in the kit's style, no new layout. deputy compares.
- Touches: ranking ui-src/, ui/, ui-src/src/kit (recopy), tests, design/FUNCTIONAL.md and TECHNICAL.md section 6 (page). No logic/ or wit/ change; if one turns out to be needed, BLOCKED.
- Constraints: the confirm step (K1c, A2) is not in this slice: a pin made on the page is stated as today (draft or person, as attitudes stores it). Issues ranking#153 to #155 may ride along when cheap.

## Sketched

## Done
### Initiative part: async-first / M3d2 — done

Ledger link: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 0fc2e28). Builds on: M3d (done, S499, ranking#112/#115 line), M3a2 (= attitudes S533, PR #172, in flight; branch slice/S533).

Part row (ledger line 91, verbatim):

| AF5 | ranking | M3d2 (new 2026-12-14, D-AF5c): ranking's role-turn failure carries attitudes' two new cases through unchanged, under the same names | owns "an order over subjects from pairwise preferences and scores, by people and agents"; consumes "attitudes" | M3a2 | no | agreed 2026-12-14 (round 1 ACCEPT, WIDEN of Cr-async's failure set) ; waits on M3a2 | |

Demand D-AF5c (ledger line 111, verbatim):

| D-AF5c | T triage (through M3b rating, M3d ranking) | attitudes | AF5: when an agent's role turn cannot start because the role's claim on that item is already held by a turn in flight, or because the participant's live-session cap is reached, the caller can tell those two apart from every other refusal, unavailability or failure, so triage can pace its batches and say which board is blocked | C1-async (changed 2026-12-14), Cr-async (changed 2026-12-14) |

Contract rows it is party to (ledger lines 126 and 123, verbatim):

| C1-async change (2026-12-14) | attitudes | rating, ranking, deliberation, triage | in addition to C1-async: the role failure gains two cases, `claim-held` (the role's claim on that item is held by a turn in flight; no second claim taken) and `session-limit` (the participant's live-session cap, from C5's `session-limit` code); every other refusal, unavailability or failure stays as it is; rating passes them through by type (C2-async), ranking under the same names (Cr-async) | owned by attitudes: C1's conformance suite, one test per case | agreed 2026-12-14 (round 1) |

| Cr-async | ranking | triage | `mods:ranking/api` on 0.2.0, every callable function async, unchanged in meaning; triage's tests use attitudes' C1-async scripted path through ranking's interface; a comparer agent's turn as one awaited call `role-turn` taking `run-role`'s arguments and an optional pair the caller already took from `next-pairs` (given: ranking checks it belongs to the ranking and the role to the frame, and takes no other pair; none: ranking picks one as `run-role` did), returning what `complete-role` returned, or a failure declared in ranking's WIT: attitudes' `role-failure` cases passed through unchanged plus ranking's own refusals before attitudes is called (`role_not_in_frame`, `no_pair`); `run-role` and `complete-role` folded into it; dropping the call cancels the turn and releases its claim, with no rejoin | owned by ranking: its contract tests, moved to async | changed 2026-12-13 (as C2-async; optional pair asked by triage, accepted by ranking round 2) |

Story AF5 (ledger line 59, verbatim; table header line 54):

| rank | story | demo | demand it builds | status |
|---|---|---|---|---|
| 4 | AF5: Alice updates to the watane release that drops `watane:host@0.1.0`, and every mod of the collection still works | `demo/up.py --check` green on the new release | watane R, every mod's part, triage T last | waits on every part |

Note: the ledger has no separate "Cr-async change (2026-12-14)" row. D-AF5c cites "Cr-async (changed 2026-12-14)", but row Cr-async above is still "changed 2026-12-13" and says "attitudes' `role-failure` cases passed through unchanged plus ranking's own refusals". The 2026-12-14 text for ranking is only in C1-async change ("ranking under the same names") and M3d2.

### S534: ranking passes attitudes' `claim-held` and `session-limit` through its comparer turn
Sketched 2026-12-15 by Deputy Paper; spec-check 8bc48f0 (by a subagent). Main line: AF5. Builder Codex, reviewer Claude. Adversary: does not run (`boundaries = ""` in ranking factory/config.toml, so no file matches).
1. Alice (or triage's agent) runs a comparer turn whose role claim on that pair is held by a turn in flight: ranking's `role-turn` returns `claim-held`, not `failed`; with the participant's live-session cap reached it returns `session-limit`, not `unavailable`; all other failures are as before. Checked on the real host with attitudes' two cases (F-AGT-1; no F-id for the two cases yet).
2. On the showcase page Alice sees which of the two it was, in her words, apart from refused, unavailable and failed (F-AGT-1 "page runs one such turn per click"; the page already names each failure).
3. A caller of ranking that never calls `role-turn` (importer, governor fixtures, MCP toolset, other calls) links and behaves as before; the order is unchanged (F-ORD-1 to F-ORD-5, no change).
- Touches: ranking's vendored attitudes WIT (`wit/deps/attitudes/attitudes.wit`, `tests/fixtures/consumer/...`, `tests/fixtures/governor/...`) and the blob pins in `scripts/check-copies.py`; `wit/world.wit` (Cr's own `role-failure`, line 60) and its copies `tests/fixtures/{consumer,governor}/wit/deps/ranking/world.wit`; `logic/src/lib.rs` (the pass-through match at ~1989); `ui-src/src/App.tsx` (message mapping, ~line 30) and `App.test.tsx`; `tests/role_e2e.py`, consumer fixture `logic/src/lib.rs`; `design/FUNCTIONAL.md`, `design/TECHNICAL.md`.
- Interfaces: Cr-async changes: ranking's `role-failure` in `wit/world.wit` (ranking's own WIT) gains `claim-held` and `session-limit` under attitudes' names; triage consumes it (part T) and must be told through the Cr change row. No other Cr function changes.
- Constraints: builds against attitudes slice/S533's WIT as it stands (`variant role-failure { refused, unavailable, failed, claim-held, session-limit }`, PR #172); edits no attitudes file; the copied attitudes.wit is byte-identical to S533's and the check-copies pin follows its blob; consumers that never call the comparer turn keep working; adapt once S533 merges (re-copy from main, re-pin, rebase); the gate's pass on real attitudes waits on S533.
- First task, the spec: bring `design/` to M3d2 before code: the spec gaps below, then spec-check.
- Merge after S533 (attitudes #172) merges: re-copy its WIT from main and re-pin check-copies.
- Ledger note: D-AF5c cites a Cr-async change (2026-12-14) row the ledger lacks; the deputy asks decompose to add it.
- Spec gaps (spec-check 8bc48f0, by a subagent):
  Read: ranking design/VISION.md, FUNCTIONAL.md, TECHNICAL.md (origin/main).
  1. FUNCTIONAL.md:57-58 (F-AGT-1): "It returns the stated attitude id or a typed refused, unavailable, failed, role-not-in-frame, or no-pair result." Gap against M3d2: lacks claim-held and session-limit. Must fix in the first task.
  2. TECHNICAL.md:199-201: "ranking's WIT `role-failure`: C1's `refused`, `unavailable`, or `failed` unchanged, or ranking's `role-not-in-frame` and `no-pair` refusals before C1." Gap: C1's set is now five cases. Must fix; say a held claim takes no second claim and is not `failed`.
  3. TECHNICAL.md:204-205 and :343-345 (claim stays "until the 60 s TTL"): not contradicted, but the `claim-held` case is exactly this window; the first task adds one sentence that a retry inside the TTL returns `claim-held`. Should fix.
  4. TECHNICAL.md:212 ("`role-turn` returns `result<string, role-failure>`") and :264-266 ("`wit/world.wit` fixes Cr-async records and signatures"): fine, but the first task names the new cases in the WIT comment (world.wit:59). Polish.
  5. TECHNICAL.md:343ff and FUNCTIONAL: the page's failure messages (App.tsx:32-38) cover the old five; the new two need F-/TECHNICAL wording for "in Alice's words". Must fix (outcome 2).
  6. Ledger gap: no "Cr-async change (2026-12-14)" row exists although D-AF5c cites it (line 111). The ledger owner (decompose) should add it before triage T reads it; not ranking's to edit. No ranking contradiction. VISION: no mention of role failures (grep empty); no change needed.
  7. Do not rely on the ledger's "WIDEN of Cr-async's failure set" wording to add a new-case-at-attitudes automatically: Cr-async says ranking declares its own failure type, so the WIT change is by hand (hence this slice), unlike rating (by type).

- Done 2026-12-15 (PR #129, rebase-merged by hand by Deputy Scissors; builder Codex, reviewer Claude, 2 rounds: r1 0/5, r2 0/1; adversary not run (no boundaries), user-sim ACCEPTED; about 2.6 h in flight). Built first on S533's round-1 interface, then switched to attitudes' `role-turn-detailed` after the deputy's S533 ruling. Ranking's own `role-failure` grew in place at `mods:ranking/api@0.2.0` (no compiled caller: triage imports 0.1.0). Polish P2.1 (what drops a turn; turn-dropped probe): #130. P1.5 (session-limit wording) held as a spec question until real C5 sessions show whether they persist. Digest: a comparer agent's turn that another live turn blocks, or that hits the session cap, now says so on ranking's page and through its interface.

### Initiative part: async-first / M3d (copied 2026-12-08 by Deputy Rock): not ready
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 2a0a530). Builds on: M3a. Status: agreed 2026-12-08 (round 2 ACCEPT); waits on M3a.
Part, verbatim: "M3d: comparer agents on attitudes' one-call role turn; the page makes one call; the version bump; its interface unchanged in meaning (the role call's shape is listed as an interface change in its slice)"
Story AF2, verbatim: "Alice runs agent roles in her apps: rating's agent raters and ranking's comparer agents finish their work, and a context-editor utterance lands its changes; each turn's answer arrives without the app reading in a loop". Demo: "rating's and ranking's showcase one-click demos, context-editor's page".
Contract C-host2 (provider watane), verbatim: "`watane:host@0.2.0`, S434 section 1.3: host streams, `stream-sink`, `stream-producer` and `https-stream` removed; `wasi:http@0.3` to the exact hosts of a mod's grants and account-bound HTTPS for an account the host holds; sessions and toolsets as host resources with today's owner checks; `state.commit`; `timers` kept, `timer-sink.fired` async; collect and subscription functions stay sync. The memory limit only". Contract tests: "watane-dev's Harness fakes and contract tests for async functions (A5); A1's record for the concurrency, cancellation and grant-check facts of D-AF1 and D-AF4".
Contract C1-roles (provider attitudes), verbatim: "an agent's role turn as one awaited call that returns the attitude id it stated, or a typed failure (refused, unavailable, failed); `run-role` and `complete-role` fold into it; a scripted path for tests and demos; C1's other calls unchanged in meaning". Contract tests: "owned by attitudes: C1's conformance suite, extended for the role call".
Hold (ledger Decisions, binds this project now): "**the hold** binds every mod part of this initiative. Until its own migration part starts, a project builds no new work on host streams, `https-stream`, host durable requests, or timers used to poll for an answer. Work in flight may finish; timers for other uses stay. Reason: under the clean break the human accepted (C1, watane#528), each such use is rewritten in that project's part; this carries watane's own hold (watane PLAN, 2026-12-08) to the mods. No consult found work in flight that it stops."

## Deputy decisions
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
