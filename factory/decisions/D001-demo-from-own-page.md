---
id: D001
date: 2026-12-02
rung: 2
trigger: door-C
door: [C]
docs: [design/TECHNICAL.md#6, design/TECHNICAL.md#9, design/VISION.md, ../attitudes/design/TECHNICAL.md#6, ../attitudes/design/FUNCTIONAL.md#F-SHW-1]
blind_agree: false
rounds: 1
codex: local
outcome: concluded
human: pending
---

# D001: the one-click demo from ranking's own page (S284 BLOCKED, applies to rating S283 too)

Raised by the S284 build team (BLOCKED 95743253, PR #35). Steward: Deputy Rock.

## Frame
# Question
How should a collective capability (here ranking; rating has the same shape) run its one-click demo from its own page, given how C1 replay and the capability's own interface are specified today?

# Facts (checked in the repositories at origin/main)
- attitudes logic/src/lib.rs (replay gate): refuses with `live_attitudes_present` when ANY log entry in the space is not a recorded role attitude.
- ranking logic/src/lib.rs `open_ranking` writes the ranking's frame with `api::state(...)` (a live attitude) before any entry or pair exists; `create_entry` likewise writes include attitudes via `api::state`. So after a ranking is opened in a space, C1 replay into that space is refused.
- A ranking page cannot call attitudes directly (F-RUN-4); today ranking's C3 (`wit/world.wit`) has no operation that calls C1 `api.replay`.
- The ranking build team for this step reported BLOCKED with this question; the planned step's sketch said "no change to ranking's own interface", which is a plan note, not a spec clause.

# Clauses (verbatim)
- watane spec/FUNCTIONAL.md F-RUN-4: "The host isolates each page from the host and from other pages. A page calls only the logic part of its own mod."
- attitudes design/FUNCTIONAL.md F-SHW-1: "The capability page starts a demo in one click: seeded subjects and the capability's agent roles, in a demo space of its own that the participant can delete. Its recorded cassette produces attitudes stamped `recorded` only while that space has no live attitude (TECHNICAL 6, Demo seed)."
- attitudes design/TECHNICAL.md §6 Demo seed: "Each capability ships a seed: subjects, a short script of role runs, and a recorded cassette of agent answers, so the demo also runs in a preview with no agent plan (`spec/FUNCTIONAL.md` F-MAKE-4). A capability's page calls `api.replay` for an item it made, using its own enabled, declared role in a space with no live attitude. Here, a live attitude is a log entry that C1 did not stamp as `recorded` through role replay, including drafts and retractions, regardless of a caller-supplied source. C1 checks the same read and write grants as role completion, stamps `recorded`, and opens no session. Once a live attitude arrives, capability replay is refused. Separately, the owner may mark a space as a demo space. The owner page then lets the participant pick the capability's shipped cassette file and enter the id of an item that capability made in the space. The page replays the cassette through C1, which accepts it only in that space, checks the role and item, and stamps `recorded` provenance. Replay never opens a harness session."
- attitudes design/TECHNICAL.md §7: "`api.replay(space, name, item, value)` is the capability's cassette path. It requires the authenticated caller's item origin, an enabled role declared by that caller, its own declared kinds, and approved reads and writes in the space. The space must hold no live attitude. The result is a role attitude with `recorded` provenance; no session opens. `owner.demo-space`, `owner.replay`, and `owner.enable-role` remain page-only owner calls."
- attitudes design/TECHNICAL.md §5: "Known limit R5.5: capability replay ignores live claims, so it may seed an item another role has claimed in an otherwise empty demo space; the result remains labelled `recorded`."
- ranking design/FUNCTIONAL.md F-API-1: "Another mod or an agent does through the interface everything the page does: list, open, govern and archive rankings; create, add and remove entries; compare, tier, state priors and retract; read the order, top-k, own scores, worklist and the attitudes behind any entry or pair. It is told when the order changes."
- ranking design/FUNCTIONAL.md: "The demo: \"rank fifteen films\", with two comparer profiles, a judge of \"the better-made film\", and a tier prior."
- ranking design/TECHNICAL.md §6: "`wit/world.wit` is C3 as built. It covers the page's actions (F-API-1) ... The page governs every ranking; a mod or agent governs the rankings it opened (S276) ... Any other caller gets `creator_page_only` ... The same interface serves the ranking page and other mods through watane's mod-to-mod calls. ... Every call returns `result<..., string>` and receives the immediate host caller identity."
- ranking design/TECHNICAL.md §9 (known limit to be dropped): "The demo replays from the attitudes page, not from ranking's page. Ranking ships a cassette for one pair in the form the attitudes page reads for `owner.replay(space, identity, name, item, value)`, and opens that page for the participant to mark the demo space and replay there. ... Ranking never writes recorded preferences in its own voice."

# Door / Fit / Kind
Door: C (a capability's public interface C3 and/or a cross-project C1 security rule). Kind: judgement.
Drivers: F-SHW-1 one click on the capability's own page; F-RUN-4 page isolation; C1's no-live-attitude gate is a security rule protecting live data from recorded seeding; F-API-1 parity between page and other mods; cost to undo across projects.

## Blind positions

## Blind position (Claude, written before reading Codex)
Options:
O1 Add a page-only C3 operation `run-demo(space)` (other callers `creator_page_only`) whose bootstrap creates the seed subjects (entries and the pair) with no attitudes, calls C1 `api.replay` for the shipped cassette in ranking's own role, and only then writes the frame and include attitudes. Changes: ranking wit/world.wit, ranking TECHNICAL §6/§9. Door C (additive, own project). Undo: remove one page-only call; no other project depends on it.
  + Follows F-RUN-4 (the page calls its own logic, which calls C1 as ranking) and TECHNICAL 6 Demo seed (C1 sees the capability as the authenticated caller).
  + Keeps C1's live-attitude gate unchanged: no cross-project security change.
  - The demo ranking briefly exists without its frame; a crash between replay and frame leaves orphan subjects with recorded attitudes in the demo space (bounded: demo space is deletable, F-SHW-1).
  - Page-only means another mod cannot start the demo: F-API-1 parity, though F-API-1's list does not name the demo.
O2 Same as O1 but open to every caller (mod/agent may call `run-demo` too). + F-API-1 parity. - Lets any mod seed recorded attitudes in a space it can write; C1 still refuses once live data exists, so the risk is small, but it widens an interface for no story.
O3 Change C1 so the capability's own state attitudes on subjects it made (frame/include) do not count as live. Changes attitudes TECHNICAL §6/§7 and logic. Door C, security rule across projects. - Weakens a security definition ("regardless of a caller-supplied source") for every capability; costlier to undo.
O4 Change nothing: keep the D13 known limit (demo from the attitudes page). - Leaves F-SHW-1 one-click unmet; the step's purpose.
Choice: O1. Its strongest con is the ordering window (orphan recorded attitudes if the frame write fails), which is an accepted cost given the demo space is the participant's to delete.

### Codex (verbatim)

The question is fairly framed as a contract conflict, but it does not yet specify enough to choose a complete implementation. The blockage is real; changing C1’s replay gate is only one possible response.

Three distinctions matter.

First, the plan’s “no change to ranking’s own interface” is not a governing constraint. Ranking’s vision explicitly includes starting a demo through its interface and says, “The page does nothing the interface cannot.” An additive C3 operation is therefore consistent with the higher-level design. ([ranking/design/VISION.md:19](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/VISION.md:19), [line 55](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/VISION.md:55))

Second, “after a ranking is opened” describes today’s implementation sequence, not a requirement that frames and inclusion attitudes precede replay. C1 checks for live **log entries**, while role replay requires an existing subject of the declared kind; it does not require an already published ranking frame. That leaves room for creating subjects, replaying, then writing structural attitudes. ([attitudes/logic/src/lib.rs:134](/Users/merlijn/Documents/local-projects/watane-mods/attitudes/logic/src/lib.rs:134), [line 60](/Users/merlijn/Documents/local-projects/watane-mods/attitudes/logic/src/lib.rs:60))

Third, the security framing needs precision. Capability replay cannot seed after live attitudes arrive; the system does allow recorded and live attitudes to coexist. The owner path explicitly permits that mixture. Treating the gate as a general prohibition on mixing would overstate its protection. ([attitudes/design/TECHNICAL.md:369](/Users/merlijn/Documents/local-projects/watane-mods/attitudes/design/TECHNICAL.md:369))

Missing decisions include whether “one click” includes first-time grants and role enablement, how the deletable demo space is provisioned, and what happens after partial failure or a second click. These affect feasibility: §7 requires “approved reads and writes,” while `owner.enable-role` remains page-only. R5.5 also means that “no live attitude” does not establish that nobody has claimed an item.

I see three principal options.

1. **Change no document; retain the owner-page fallback and defer completion.**

   For: this preserves the existing security boundary and matches the documented known limit: “The demo replays from the attitudes page.” Owner replay can operate after ranking’s structural writes, so this fallback remains technically meaningful. ([ranking/design/TECHNICAL.md:276](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/TECHNICAL.md:276), [attitudes/logic/src/lib.rs:883](/Users/merlijn/Documents/local-projects/watane-mods/attitudes/logic/src/lib.rs:883))

   Against: it fails “The capability page starts a demo in one click.” It is an honest deferral, not a compliant solution. It also retains an incomplete demonstration: the shipped cassette has one comparer answer rather than the promised two comparers, judge and tier prior. ([ranking/design/TECHNICAL.md:283](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/TECHNICAL.md:283), [ranking/design/FUNCTIONAL.md:71](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/FUNCTIONAL.md:71))

2. **Add a public C3 demo operation and replay before structural attitudes.**

   The operation would create the ranking, item, entry and pair subjects, declare the shipped roles, replay the cassette through C1, and only then write frame and inclusion attitudes. It would use internal construction helpers rather than calling today’s `open-ranking` first.

   For: this follows F-RUN-4’s “only the logic part of its own mod,” preserves F-API-1 parity, and retains C1’s literal no-live rule. Subject references already describe the ranking structure independently of frame and membership attitudes. ([ranking/design/TECHNICAL.md:31](/Users/merlijn/Documents/local-projects/watane-mods/ranking/design/TECHNICAL.md:31)) Recorded provenance remains C1’s responsibility, satisfying “Ranking never writes recorded preferences in its own voice.”

   Against: this requires more than adding a replay wrapper. `open-ranking` immediately writes its frame, and `create-entry` invokes `add`, which writes inclusion. Those paths need separation into construction and publication. ([ranking/logic/src/lib.rs:1110](/Users/merlijn/Documents/local-projects/watane-mods/ranking/logic/src/lib.rs:1110), [line 1201](/Users/merlijn/Documents/local-projects/watane-mods/ranking/logic/src/lib.rs:1201), [line 1168](/Users/merlijn/Documents/local-projects/watane-mods/ranking/logic/src/lib.rs:1168)) Partial replay and concurrent live writes require explicit recovery behavior. Most significantly, sequencing does not supply grants or enabled roles.

3. **Add C3 demo support and change C1’s eligibility rule.**

   For example, permit replay alongside specifically authorized structural initialization in a tightly bounded demo space.

   For: this accommodates ranking’s existing construction sequence and addresses the practical mismatch between “no live attitude” and capabilities whose setup itself consists of attitudes. It could provide one shared mechanism for ranking and rating.

   Against: this changes the explicit definition covering every non-recorded log entry, “including drafts and retractions.” A generic exemption for “structural” attitudes would require a trustworthy classification; a capability-controlled label would weaken the boundary. ([attitudes/design/TECHNICAL.md:199](/Users/merlijn/Documents/local-projects/watane-mods/attitudes/design/TECHNICAL.md:199)) It also requires C3 work anyway: F-RUN-4 still prevents direct page-to-C1 calls.

I would choose **option 2**, keeping the replay gate intact and adding an explicit, reusable demo operation to C3. Update the technical contracts and remove the known limit when implementation meets the functional promise.

Its strongest con is bootstrap: an authorized-space demo is not automatically a first-use, one-click demo. Acceptance criteria must resolve grants, enabled roles and deletion. If those require a narrowly scoped provisioning extension, include it explicitly; do not declare the blocker solved merely because replay now precedes the frame.
## Tree after merge

```
Q How should ranking (and rating, same shape) run its one-click demo from its own page?
O0 change no document; keep the demo on the attitudes page (known limit). door none. undo: n/a
   + keeps C1 boundary; owner replay works after structural writes [codex, attitudes lib.rs:883]
   - fails F-SHW-1 "starts a demo in one click" [both, diagnostic: yes] status: open
O1 page-only C3 `run-demo`: create subjects, replay via C1 api.replay as ranking, then write frame/include. door C (own project). undo: drop one call.
   + F-RUN-4 page calls own logic; C1 gate unchanged [both]
   - violates ranking VISION "everything ranking does, another mod or an agent can ask for" and A7 Interface first [codex, ranking VISION.md:19-21,55; diagnostic: yes] status: open
O2 same as O1 but callable by every C3 caller (the caller becomes the demo ranking's opener). door C (own project). undo: drop one call.
   + F-RUN-4, F-API-1 parity, ranking VISION interface-first; C1 gate unchanged [both]
   - open-ranking/create-entry must split into construction and publication [codex, ranking lib.rs:1110,1168,1201; diagnostic: no]
   - partial failure between replay and frame write leaves recorded attitudes on orphan subjects in the demo space; second click must be defined [both; diagnostic: no] status: accepted cost? (space is deletable, F-SHW-1)
   - sequencing does not supply first-use grants or enable roles (owner.enable-role page-only) [codex; diagnostic: yes vs "one click"] status: open — candidate rebuttal: the step's outcome 3 shows `not_granted`/`role_disabled` as a readable message with the Attitudes-page path; one click holds once grants and roles are in place
O3 C3 op plus a C1 exemption for structural attitudes in a demo space. door C, cross-project security rule. undo: costly.
   + one mechanism for ranking and rating; fits today's construction order [codex]
   - weakens "regardless of a caller-supplied source"; needs a trusted classification [both, attitudes TECHNICAL.md:199; diagnostic: yes]
Positions: blind: claude O1, codex O2.
```

## Round 1

Claude moved O1 -> O2, moved by the argument: ranking VISION 'everything ranking does, another mod or an agent can ask for' and A7 Interface first (raised by Codex, blind). Codex (verbatim):

**(a)** The strongest case for **O1**, which I did not choose, is that starting a shipped demonstration looks like page orchestration: select the fixture, create its subjects, replay its answers, then publish the ranking. A page-only operation could keep that workflow narrow while preserving C1’s checks and F-RUN-4’s isolation. Ranking already distinguishes the page from other callers when governing rankings, so caller-specific authority is not inherently foreign to C3. O1 also avoids immediately promising every caller a supported demo lifecycle, including retries, abandoned spaces and ownership.

That is a substantial scope argument. Its weakness is contractual: ranking’s vision expressly includes starting a demo among the actions its interface supports for other mods and agents. Making this operation page-only therefore needs an explicit exception to interface parity. Calling it orchestration does not establish that exception.

**(b)** My strongest objection to **O2**, my original choice, is that I treated a solution to replay ordering as too close to a solution to the complete user journey. Moving replay before frame/include writes removes `live_attitudes_present`; it does not establish authorization. C1 still requires approved kinds and enabled roles in the particular space. A fresh demo space can therefore fail before producing the promised demonstration.

There is also a consequential failure boundary: after publication writes the first live attitude, replay cannot resume. A successful cassette followed by incomplete publication needs recoverable publication state; incomplete replay needs a defined continuation or restart. “The participant can delete the space” limits cleanup costs, but does not itself specify correct retry behavior. O2 is a sound direction only if these boundaries become part of its contract.

**(c)** I still choose **O2 as the implementation direction**, while withdrawing any claim that it alone satisfies first-use one-click operation.

Expose `run-demo` through ranking’s C3, callable by the page and other C3 callers, with the initiating caller recorded as opener. Ranking logic remains C1’s authenticated capability caller: another mod does not acquire ranking’s identity or its owner privileges. This preserves isolation, interface parity and the existing replay gate.

Construction must create the required subjects and pair items without emitting attitudes. Replay the complete shipped cassette through C1, then publish the frame, includes and other live structural attitudes. Ordinary creation operations can reuse those internal construction and publication helpers. The public operation should return enough information to identify an incomplete demo and define whether another invocation resumes it or starts over. It must never replay into a published space containing live attitudes.

The full film demonstration also matters: fifteen subjects plus one replayed pair does not discharge the specified two comparer profiles, judge and tier prior.

No argument persuaded me to prefer O1’s parity exception or O3’s security exception. The argument that changed my assessment is narrower: sequencing solves the live-attitude conflict, but the authorization journey remains a separate unresolved requirement. The plan note forbidding interface changes should yield to the higher-level contracts.

**(d)** The con **“sequencing does not supply first-use grants or enabled roles” still blocks claiming full F-SHW-1 compliance**. The candidate rebuttal does not rebut it. Readable `not_granted` and `role_disabled` messages with an Attitudes-page path are appropriate failure behavior; they cannot turn a multi-step first-use journey into one click. Nor are these merely installation prerequisites: grants and role enablement are scoped to the demo space.

I would accept those messages as interim behavior, explicitly recorded as a remaining limitation. Completing the requirement needs either an expressly agreed interpretation that one click begins *after* space-specific authorization, or a separately designed authorization/bootstrap path preserving participant approval. O2 should proceed as the chosen mechanism; the unconditional first-use promise remains blocked until that decision is made.
Positions: blind: claude O1, codex O2; r1: claude O2 (moved by O1's VISION con), codex O2. No round 2: choices agree.

## Conditions
1. Same option at the end: yes (O2).
2. Every change names its argument: yes (Claude: ranking VISION interface first).
3. Diagnostic cons against O2: first-use grants and enabled roles are an accepted cost for both sides, recorded as a known limit (readable `not_granted` / `role_disabled` with the Attitudes-page path); not a claim of full F-SHW-1 first-use. Yes.
4. Keeps every VISION clause, no Door H: yes (C1's gate unchanged).
5. Deciding facts checked in the repositories: attitudes logic replay gate (any non-recorded log entry in the space refuses), ranking open_ranking/create_entry write state attitudes. Yes.
6. Each option steelmanned by a side that did not choose it: O0, O1, O3 by Codex (blind and r1); O2 by Claude before choosing it. Yes.

## Outcome
O2. Ranking C3 gains `run-demo` (name the build team's choice), callable by the page and every C3 caller; the caller becomes the demo ranking's opener. It creates the seed subjects and items with no attitudes, replays the shipped cassette through C1 `api.replay` as ranking, and only then writes frame and include attitudes, through construction and publication helpers shared with open-ranking and create-entry. It defines what a second call or a partial failure does (resume or start over), and never replays into a space holding a live attitude. C1 is unchanged. Known limit, recorded in TECHNICAL 9: on first use in a space, grants and role enablement still go through the Attitudes page. The same shape applies to rating's demo (S283).
Spec edits: ranking design/TECHNICAL.md 6 (the call), 9 (D13 paragraph replaced by the first-use limit); by the S284 build team.
