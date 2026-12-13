# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### Initiative part: async-first / M3d (copied 2026-12-13 by Deputy Rock): ready
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 005a37e). Builds on: M3a (attitudes S493, attitudes#130, acf98f0d, done 2026-12-13). Line, verbatim:
| AF2, AF5 | ranking | M3d: comparer agents on attitudes' one-call role turn; the page makes one call; its C1 calls through C1-async; its own interface offered as Cr-async (every callable function async, unchanged in meaning); the version bump | owns "an order over subjects from pairwise preferences and scores, by people and agents" | M3a | no | agreed 2026-12-08, widened 2026-12-12 (round 1 ACCEPT); waits on M3a | |
Story AF2, verbatim: "Alice runs agent roles in her apps: rating's agent raters and ranking's comparer agents finish their work, and a context-editor utterance lands its changes; each turn's answer arrives without the app reading in a loop". Demo: "rating's and ranking's showcase one-click demos, context-editor's page".
Hold (ledger Decisions, binds this project now): "**the hold** binds every mod part of this initiative. Until its own migration part starts, a project builds no new work on host streams, `https-stream`, host durable requests, or timers used to poll for an answer. Work in flight may finish; timers for other uses stay. Reason: under the clean break the human accepted (C1, watane#528), each such use is rewritten in that project's part; this carries watane's own hold (watane PLAN, 2026-12-08) to the mods. No consult found work in flight that it stops."
Contracts, verbatim:
| C-host2 | watane | every mod | `watane:host@0.2.0`, S434 section 1.3: host streams, `stream-sink`, `stream-producer` and `https-stream` removed; `wasi:http@0.3` to the exact hosts of a mod's grants and account-bound HTTPS for an account the host holds; sessions and toolsets as host resources with today's owner checks; `state.commit`; `timers` kept, `timer-sink.fired` async; collect and subscription functions carry no future, stream or resource; since A7 (S466) they may be async in 0.2.0, each subscription function matching its outlet function, async ABI included, and an outlet may add functions in a compatible version. The memory limit only | watane-dev's Harness fakes and contract tests for async functions (A5); A1's record for the concurrency, cancellation and grant-check facts of D-AF1 and D-AF4 | agreed (the human, C1 to C11, watane#528); changed 2026-12-12 (A7, S466: subscription and collect functions no longer bound to sync) |
| C1-async | attitudes | rating, ranking, deliberation, triage | `mods:attitudes/api` on 0.2.0: every function async, unchanged in meaning, errors, grants and the source guarantee; an agent's role turn as one awaited call that returns the attitude id it stated, or a typed failure (refused, unavailable, failed), `run-role` and `complete-role` folded into it; a scripted path for tests and demos (its form is attitudes' to design in M3a). Replaces C1-roles (2026-12-08), which kept C1's other calls sync | owned by attitudes: C1's conformance suite, extended for the role call and moved to async | agreed 2026-12-12 (attitudes, rating, ranking, deliberation, triage ACCEPT, round 1) |
| Cr-async | ranking | triage | `mods:ranking/api` on 0.2.0, every callable function async, unchanged in meaning; a scripted path for triage's tests | owned by ranking: its contract tests, moved to async | agreed 2026-12-12 (both ACCEPT, round 1) |

### S499 ranking: comparer agents on attitudes' one-call role turn, and ranking's interface is async (async-first M3d, C1-async, Cr-async)
Sketched 2026-12-13 by Deputy Rock. Main line: AF2 (with S498 rating). Builder Codex, reviewer Claude. Initiative part: async-first / M3d (above, contracts verbatim).
1. Alice runs ranking's showcase one-click demo with comparer agents: the page makes one call per comparison, each agent comparison is one awaited call to attitudes' role turn (C1-async), and the order updates; nothing in ranking polls or reads in a loop; a refused, unavailable or failed turn shows on the page as which one it was.
2. The order ranking computes is unchanged against main for the same preferences and scores (a fixture run before and after the move).
3. Every callable function of `mods:ranking/api` is async on `watane:host@0.2.0` (Cr-async), unchanged in meaning; its contract tests move to async and a scripted path serves triage's tests with no provider.
4. Ranking installs and runs on the rc.9 host (the version bump), its page still hears changes through its subscription exports (D-AFs).
- Touches: this repository only (`wit/`, `logic/`, `ui-src/`, `scripts/check-copies.py` pins, `tests/`, `design/`). Interfaces: C1-async consumed as attitudes built it in S493; Cr-async provided (triage consumes it in part T).
- Constraints: the hold is lifted for this part; no new host streams, durable requests or polling timers. Ranking merges by hand.
- spec-check: not run by the deputy; the foreman's first task runs it on design/ and brings FUNCTIONAL/TECHNICAL to M3d before code, reporting contradictions as a question.

## Done

### Initiative part: async-first / M3d (copied 2026-12-08 by Deputy Rock): not ready
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/async-first.md (commit 2a0a530). Builds on: M3a. Status: agreed 2026-12-08 (round 2 ACCEPT); waits on M3a.
Part, verbatim: "M3d: comparer agents on attitudes' one-call role turn; the page makes one call; the version bump; its interface unchanged in meaning (the role call's shape is listed as an interface change in its slice)"
Story AF2, verbatim: "Alice runs agent roles in her apps: rating's agent raters and ranking's comparer agents finish their work, and a context-editor utterance lands its changes; each turn's answer arrives without the app reading in a loop". Demo: "rating's and ranking's showcase one-click demos, context-editor's page".
Contract C-host2 (provider watane), verbatim: "`watane:host@0.2.0`, S434 section 1.3: host streams, `stream-sink`, `stream-producer` and `https-stream` removed; `wasi:http@0.3` to the exact hosts of a mod's grants and account-bound HTTPS for an account the host holds; sessions and toolsets as host resources with today's owner checks; `state.commit`; `timers` kept, `timer-sink.fired` async; collect and subscription functions stay sync. The memory limit only". Contract tests: "watane-dev's Harness fakes and contract tests for async functions (A5); A1's record for the concurrency, cancellation and grant-check facts of D-AF1 and D-AF4".
Contract C1-roles (provider attitudes), verbatim: "an agent's role turn as one awaited call that returns the attitude id it stated, or a typed failure (refused, unavailable, failed); `run-role` and `complete-role` fold into it; a scripted path for tests and demos; C1's other calls unchanged in meaning". Contract tests: "owned by attitudes: C1's conformance suite, extended for the role call".
Hold (ledger Decisions, binds this project now): "**the hold** binds every mod part of this initiative. Until its own migration part starts, a project builds no new work on host streams, `https-stream`, host durable requests, or timers used to poll for an answer. Work in flight may finish; timers for other uses stay. Reason: under the clean break the human accepted (C1, watane#528), each such use is rewritten in that project's part; this carries watane's own hold (watane PLAN, 2026-12-08) to the mods. No consult found work in flight that it stops."

## Deputy decisions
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
