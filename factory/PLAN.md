# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

### S378 ranking: the toolset, drafts only (VISION order of work 4; main line)
Sketched 2026-12-05 03:55 UTC by Deputy Rock. Builder Codex (rule 3: S376 Codex, S377 Claude), reviewer Claude. spec-check 7cfc8fa (Sonnet, unconfirmed by Codex): findings 1 to 6 are scoped below.
A person's coding agent uses ranking as an MCP toolset served by the host at `/mcp/<toolset>` (as attitudes does, attitudes design/TECHNICAL.md 7): it lists rankings, adds entries, drafts comparisons, reads the order and top-k with certainty, and takes next pairs, with the participant's consent; its comparisons reach the person as drafts they confirm on attitudes.
1. With a toolset of ranking's `api` functions configured and consented on a real watane, an agent's MCP `tools/call` adds entries, reads `order`/`top` with certainty per place and takes `next-pairs`. F-AGT-6 (part).
2. An agent's comparison through the toolset arrives as a draft; the person confirms it and the order changes; a call that asks to state in the agent's own voice is refused (`external_voice_unavailable`) and writes nothing; declining a pair writes nothing. F-AGT-2 (the drafts half), F-AGT-3.
3. An agent learns that the order changed by reading it again (a version or changed-since field it can compare), since tools have no events; the TECHNICAL section says so. F-API-1 (the tool form of "told when the order changes").
4. design/TECHNICAL.md gains the toolset section: which functions are tools and which are not, the identity an MCP caller carries for drafts and for governing a ranking it opened (host `Caller::Agent(<handle>)`), WIT-to-JSON mapping; the stale "C1 has no history" lines are corrected (attitudes `history` exists since S273). FUNCTIONAL F-AGT-6 ("in its own voice or as drafts") is reworded to what is built, as a spec diff in the PR.
- Touches: ranking only: `logic/`, `wit/` only if a call needs it, `tests/`, `design/FUNCTIONAL.md`, `design/TECHNICAL.md`. Interfaces: C3 is served as tools. Not attitudes, rating or watane.
- Leaves out: own voice and outside judges whose assessments count (F-AGT-4's outside voice; Waiting on the human, own voice); retract from the page (attitudes#85).
- Outcomes run on a real watane with a scripted MCP client; no real model needed.

## Done

## Deputy decisions
- S378 (Rock, 2026-12-05): the toolset is built drafts-only; an outside agent's own voice and a judge service wait (spec-check found C1 cannot stamp an outside caller). FUNCTIONAL wording narrowed in the slice; VISION wording proposed to the human. undo: a later slice adds own voice once C1 checks delegation.
- S327 (Scissors, 2026-12-04): outcome 3 (#41, retract from the page) is cut. attitudes main has no retract control and no attitude link target (attitudes#85, which also covers F-APP-4). Building retract here through a C1 delegation would relax attitudes' voice check, so that choice stays with the human. Undo: the follow-up slice once attitudes#85 lands.

- 2026-12-03 (Deputy Rock, S318 r1): accepted risk: pair names after a page reload, and pairs the page never offered, stay "pair N"; the limit already in design/TECHNICAL.md (`inspection` carries no title; S280). Outcome 3 narrowed to within a session. undo: the title slice.

- D001 (rung 2, Door C, 2026-12-02): S284 demo runs through a new C3 `run-demo` open to every caller; seed subjects, C1 replay, then frame/include; C1 unchanged; first-use grants/roles stay a known limit. Record: factory/decisions/D001-demo-from-own-page.md. undo: drop the call.

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human
- Ahead (needed by the judge-service half of ranking step 4, after S378): an outside agent stating attitudes **in its own voice** (a caller signature or delegation that C1 checks; attitudes Q2). Today C1 stamps the capability mod, so S378 builds a drafts-only toolset. Options: (a) keep drafts only and reword the VISION step to say the own voice and judge service come later; (b) design checked delegation in attitudes first (Door C/H, touches C1). Recommendation: (a) now, (b) as an attitudes design slice when a story needs a judge service. Vision wording is yours to approve.

## Friction

- 2026-12-03 (Deputy Rock): 3rd time spec-trace.sh misreads ids (S314 P1.4 and S318 F1.2: it counts its own help comment "F-SHW-K1 to K3" as evidence; S315 F1.1: ids joined by _ in test names). Proposed to the human as a plugin fix.
- 2026-12-02 (Deputy Paper): S276 put `DELIVERED` in the PR body only, not in a head commit subject, so watch-all (head subject only) never woke and the slice waited 90 min for review; S277 (Codex) did the same. Propose: watch-all also wakes on a PR body that starts with DELIVERED, or the foreman's delivery step requires the marker commit.
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.

## Suite time
