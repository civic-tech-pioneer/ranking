# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S484 ranking upkeep: S478 and S337 polish (ranking#104, ranking#66)
Sketched 2026-12-13 by Deputy Rock. Upkeep lane: the main line (M3d) waits on attitudes M3a, which waits on agentic-harness S480; no slice in flight touches ranking. Builder Codex, reviewer Claude. Exempt from the size rule (upkeep).
1. Each item of ranking#104 (P1.1 to P1.3 and the "Inspect a pair" width follow-up) is fixed with a test that fails without the fix where a test can pin it; the 375 px page no longer widens on a long unbroken pair title (*polish*).
2. Each item of ranking#66 (P2.1 to P2.10) is fixed or, for P2.5 (one `api.inspect` per entry), left as the accepted limit it is, said so in the PR; the test-strength items (P2.1 to P2.4) are fixed first, since they leave existing checks hollow (*polish*).
- Touches: `ui-src/src/` (App.tsx, styles.css, tests), `tests/` (role_e2e.py, demo_e2e.py, toolset_e2e.py), `scripts/check-copies.py`. Interfaces: none (no C3 or C1 change, no version bump).
- Constraints: the hold binds (no new work on host streams, `https-stream`, host durable requests, or timers used to poll). No change to the role call (M3d's). `deputy compares` the narrow-screen fixes against design/ where a design exists. PR body: `Fixes #104`, `Fixes #66` only when every item is done; else `Refs` and a comment with what is left.
- spec-check: not run; no spec document changes (upkeep).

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
