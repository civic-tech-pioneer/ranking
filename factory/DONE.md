# Done

Merged slices, oldest first: each sketch as it was, and one digest line (deputy skill, section 6).

### S249: Fay orders items by comparing pairs; two comparer agents make the top five sure (Initiative part: collective-stack / P3: done)

Sketched 2026-12-01 ~17:05 UTC by Deputy Paper. Builder codex (rule 3: of the last two, S247 was Claude), reviewer claude. First slice of this repository; larger than usual because the ledger part is one story (VISION order of work steps 1 and 2, plus top-k without a prior); the foreman sends a split proposal (`BLOCKED`) past 20 tasks. Runs beside rating S248 (no shared files).
Ledger part P3 (verbatim, ledger https://github.com/civic-tech-pioneer/watane-mods/blob/931c274/initiatives/collective-stack.md): | ST2 | ranking | P3: steps 1 and 2 and top-k: rankings, pairwise preferences, Bradley-Terry per author and pooled, split, comparer role, next-pairs worklist, top-k with confidence without a prior, own entries, the page (list, inspect, govern, compare) with its demo seed and cassette (no prior until P4) | owns "an order over subjects from pairwise preferences and scores, by people and agents" | P1 | no | agreed | |
Contract C1 (verbatim): | C1 | attitudes | rating, ranking, deliberation, triage | `attitudes.wit` (attitudes TECHNICAL 7): `subject(space, type, title, body, refs) -> id`, `get(id)`; `state(space, subject, kind, value, basis, prov, voice)`, `draft(...)` (also with `basis`: opinion or assessment, attitudes F-ATT-5), `retract(space, subject, kind, voice)`; `current(space, kinds, subjects?) -> list<attitude>`; `drafts(space)`; `confirm(drafts)` shown in the attitudes page, never by the caller; `claim(space, worklist, item, ttl)`, `claims(space)`; event `changed` with no space and no kind (a subscriber re-reads through checked calls). F-SAF-1 (attitudes D001, 2026-12-01): a `declare` call bound to the host caller identity names the kinds a capability reads and writes; the participant approves per space on the attitudes page; access = declared ∩ approved; a kind is owned by the full identity that declared it for writing; attitudes stamps caller and space into origin and prov; a grant covers the immediate caller only. Plus the attitudes-agg Aggregate contract (TECHNICAL 4: pure, deterministic, versioned, lenses as parameters, worklists as aggregates), which travels as source: each capability mod carries a verbatim copy of the crate's source under `logic/src/attitudes_agg/`, headed with the attitudes commit it came from, and its CI fails when the copy differs from that commit (a check attitudes ships); the crate uses only watane-dev's allowlisted crates and the UI kit (TECHNICAL 6). Recorded cassettes replay only into demo spaces, provenance "recorded". | owned by attitudes: a conformance suite for attitudes.wit and an oracle test of any engine against the recompute engine on seeded random logs; consumers run it | agreed |
Contract C3 (verbatim): | C3 | ranking | triage | `ranking.wit` (ranking TECHNICAL 6): `open-ranking(space, frame) -> ranking`; `add`, `remove(ranking, list<subject>)`; `prefer(ranking, a, b, a or b or equal, voice or draft)`; `tier(ranking, subject, tier, voice or draft)`; `order(ranking, lens) -> list<row>`; `top(ranking, lens, k) -> list<row>`; `own(ranking, author)`; `next-pairs(ranking, lens, taker, count)`; event `order-changed(ranking)`; `prior` (stated priors). The full interface is ranking TECHNICAL 6. | owned by ranking: PairwiseFit golden values and order-independence | agreed |
Contract C5 (verbatim): | C5 | agentic-harness | rating, ranking, deliberation | A client imports `mods:agent@0.1.0` `sessions` (harness TECHNICAL 2.3): `profiles()`, `check(profile, overlay)`, `start(key, profile, overlay, input)` idempotent by key, returning a session id at once; `attach(session, after, caps)` or `read(session, after, before, max)`; `delete`. Only the participant gives a client a profile (9.10): a capability may offer its role profile (`offers.profiles`, 2.3); the participant adopts (`store`) and allows it for that client (`allow`, an `agent-access.ask` answered in the app); `start` uses the pinned version; `withdraw` ends its turns. Tool-less: `tools: []` on Claude, no toolsets, skills or delegates on OpenAI (11, 9.5); the overlay only narrows (`system-prompt-append` carries the role's prompt). The answer (9.4): a `message` entry with role `agent`, then a `turn` entry ending `idle` or `idle {failed}`; with the profile's `json-schema` the kernel checks the structured answer. No kernel replay of recorded answers. | owned by agentic-harness: stage F's AGT-J7 (case 86), run against the kernel and the P12 mock; cloud teams test on `watane-dev serve --script` with dev's fake claude, scripted Responses server and fake access answers (watane S172 `094804b8` or later) | agreed |
Contract C6 (verbatim): | C6 | watane | every capability | Mod-to-mod typed interfaces as built (spec TECHNICAL 3, 4; host 4.5, 6.4, 9.1 to 9.3). An event reaches the subscribing mod's export only; its pages get it when that mod re-emits its own event (host 8.5: watane.js "reaches only its own mod"). | owned by watane: P10's two-fixture-mod test | agreed |
Story: ST2, Fay (Dana in design/FUNCTIONAL.md section 3) orders items by comparing pairs; two comparer agents make the top five sure. Demo: ranking's page, one-click demo, own and pooled order, top-k sure/likely, next-pairs worklist.

Outcomes (a user-sim checks each on the real programs, `watane-dev serve` with the P12 mock harness for the roles):
1. Fay opens a ranking with a criterion, creates entries (title, link), adds existing subjects of the space, and another mod adds one through `ranking.wit` (C3) under a grant; she removes and re-adds one and its preferences stop and resume counting (F-RNK-1 to 3, 5, 6; F-APP-K1 to K3).
2. She compares on "this or that" by one key per pair, the worklist giving coverage first (each entry in two of her comparisons), then the pairs that most change the top-k; the ladder and her own order (1 to 9 own score) update; re-judging a pair either way round replaces it; the order is the same in any arrival order, and PairwiseFit golden values pass (F-PRF-1 to 3, 5; F-ORD-1 to 4; F-WRK-1 to 3; F-SHW-K1 to K3).
3. She asks for the top five and sees each marked sure or likely, with the top-k line on the ladder; she enables two comparer profiles and a judge through `mods:agent` `sessions` (C5, scripted by the P12 mock); they compare blind (criterion and two entries only) in their own agent voices, may decline (nothing written), and the top five firms up; lenses people/agents/both and opinions/assessments/both change fit, own scores, order, top-k and split marks (F-ORD-5, F-AGT-1, 3, 4, 5; F-SHW-K4).
4. Every pair and author opens to the preferences behind it (author, voice, basis, state, provenance, history) (F-APP-K4); an entry the authors disagree on is marked split (F-ORD-3).
5. The one-click demo "rank fifteen films" seeds a demo space and replays its recorded cassette through attitudes' role pattern (provenance "recorded"), without the tier prior until P4; `order-changed` reaches importers (C6 re-emit pattern).

Touches: everything (new repository): `wit/`, `logic/` (with the verbatim `attitudes_agg` copy and its check, C1), `ui-src/` and `ui/` (from attitudes' UI kit), `tests/`, `design/TECHNICAL.md` (section 6 from proposal to the built signatures). Interfaces: `ranking.wit` (C3, public, new: costly to undo, so the foreman writes its design to the deputy before code, leaving room for P4's `tier` and `prior` calls); a pair subject's refs name the two entries (D2, `[ranking, a, b]`); it imports `attitudes.wit` (C1) and `mods:agent@0.1.0` `sessions` (C5).
Constraints: builds on the real P1 (attitudes main) and the real P12 mock; no other fakes. No priors, tiers, fusion or tier board (P4: F-RNK-4, F-PRF-4, 6, F-SHW-K5), and no MCP toolset (VISION step 4: F-AGT-2, 6, the journey's coding-agent priors). Caller voice: derived from the host caller identity; `self` only from ranking's own page; creator-only calls only from its own page (attitudes TECHNICAL 7). Ranking reads only its own kinds. `deputy compares` the page with the canvas https://claude.ai/artifact/C4BjPjTToba2GCiY6XLvBm (ranking's page) and attitudes' page before merge.
spec-check fbf61ec (rulings; the foreman fixes the lower document in the slice):
- A person's comparison from ranking's page reaches attitudes as a `draft` the person confirms on the attitudes page (attitudes TECHNICAL 7 as built takes `self` only from its own page); the page shows the person's pending drafts as theirs with a link to confirm. Same question to the human as rating S248 (rating PLAN, Waiting on the human).
- Creator-only calls (frame, include policy, mute, judges) are taken only from ranking's own page (ledger decision, caller voice); the frame is ranking's own attitude, so "author is the creator" needs no key check.
- The frame holds k for the top-k (default 5, the story's top five), set on the page; `next-pairs` and `top` default to it.
- Muted voices go into the frame and `set-frame`: agent voices only (attitudes F-AGT-4), stored, counting nowhere.
- Who computes subject ids is the foreman's design (TECHNICAL 2 keys against attitudes `subject() -> id`); the same subject added again stays the same entry (F-RNK-3).
- Membership with an open policy: the latest include or remove by an author allowed to add counts (attitudes `seq`), the same in any arrival order of preferences (F-PRF-5 covers preferences).
- The page shows a taker the pair only (F-WRK-3); need, reason and priority are for callers of the interface.
- `tier`/`prior` basis and the blend (Q1) wait for P4. Fix "place" (rank) against the own 1 to 9 score in the terms table.

Digest: Fay orders items by comparing pairs; two comparer agents and judges in their own voices fill the next pairs, Bradley-Terry per author and pooled, top five with confidence, and the page lists, inspects, governs and compares. Builder codex, reviewer claude; r1 8/14, r2 1/10, r3 0/2 approve; user-sim ACCEPTED (reading plus macOS CI importer_e2e); adversary not run (no boundaries). Merged PR #3 2026-12-02 ~02:05 UTC (squash 00124bec), ~9 h in flight. Cuts: history (attitudes#29), demo replay page-only (attitudes#31). Upkeep #6-#14.

### S271: Fay places entries in tiers or states priors, and the order fuses them with the comparisons (Initiative part: collective-stack / P4)

Sketched 2026-12-02 ~02:10 UTC by Deputy Rock. Builder claude (rule 3: S269 and S270 are Codex), reviewer codex. spec-check not run: ranking's design is a day old and S249's three review rounds read it against the code; TECHNICAL 8 Q1 is ruled below, Q2 to Q4 are step 2's and stand as built.
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md (c68eed6). Part P4, verbatim:
| ST3 | ranking | P4: step 3: tiers and stated priors (`ranking.prior`, per mille with a label, from the creator's voices), fusion, top-k with the prior | owns "an order over subjects from pairwise preferences and scores" | P3 | no | agreed | |
Contract it is party to, verbatim:
| C1 | attitudes | rating, ranking, deliberation, triage | `attitudes.wit` (attitudes TECHNICAL 7): `subject(space, type, title, body, refs) -> id`, `get(id)`; `state(space, subject, kind, value, basis, prov, voice)`, `draft(...)` (also with `basis`: opinion or assessment, attitudes F-ATT-5), `retract(space, subject, kind, voice)`; `current(space, kinds, subjects?) -> list<attitude>`; `drafts(space)`; `confirm(drafts)` shown in the attitudes page, never by the caller; `claim(space, worklist, item, ttl)`, `claims(space)`; event `changed` with no space and no kind (a subscriber re-reads through checked calls). F-SAF-1 (attitudes D001, 2026-12-01): a `declare` call bound to the host caller identity names the kinds a capability reads and writes; the participant approves per space on the attitudes page; access = declared ∩ approved; a kind is owned by the full identity that declared it for writing; attitudes stamps caller and space into origin and prov; a grant covers the immediate caller only. Plus the attitudes-agg Aggregate contract (TECHNICAL 4: pure, deterministic, versioned, lenses as parameters, worklists as aggregates), which travels as source: each capability mod carries a verbatim copy of the crate's source under `logic/src/attitudes_agg/`, headed with the attitudes commit it came from, and its CI fails when the copy differs from that commit (a check attitudes ships); the crate uses only watane-dev's allowlisted crates and the UI kit (TECHNICAL 6). Recorded cassettes replay only into demo spaces, provenance "recorded". | owned by attitudes: a conformance suite for attitudes.wit and an oracle test of any engine against the recompute engine on seeded random logs; consumers run it | agreed |
Story ST3 (with triage P5 next, which builds on P2, P3 and P4). Builds on P3 (done: S249, #3). VISION order of work 3.

Outcomes:
1. The creator chooses the prior (none, the authors' tiers, or stated priors) and can change it (F-RNK-4); the order follows at once.
2. With tiers, an author places an entry in S to F, placing again replaces it, and retracting forgets it (F-PRF-3, F-PRF-4); with stated priors, the creator states a per-mille value with a label, and a mod or agent states one only with the creator's consent, its provenance naming where it came from (F-PRF-6).
3. The fused score blends the prior and the comparison strength into [0, 1] with its tier label, and each entry shows fused score, tier label, strength, prior, comparisons and each author's own place (F-ORD-1, F-ORD-2); top-k with confidence uses the prior.
4. The interface does everything the page does for tiers and priors (F-API-1), added to `ranking.wit` without breaking S249's callers; the page shows the prior choice, tier placing and stated priors, styled like S249's page.

Touches: `wit/`, `logic/`, `ui-src/` and `ui/`, `tests/`, `design/TECHNICAL.md` (the fusion section and Q1).
Interfaces: `ranking.wit` grows (additive; triage P5 will read it); C1 kind `ranking.prior` declared and approved like S249's kinds.
Constraints: the comparer and judge roles stay as S249 built them. History stays the attitudes#29 limit. Deputy ruling on TECHNICAL 8 Q1 (cheap to undo, a weight): keep the proposed s/(1+s) strength in the 0.7/0.3 blend; record it in TECHNICAL as decided, revisable.
Merged 2026-12-02 PR #16 (735c2dfa). A person orders items with tiers and stated priors fused into one ladder with a certainty band; a mod-stated prior counts only once the creator confirms. Builder claude, reviewer codex (+ Claude user-sim rounds: Codex env has no toolchain); r1 2/0, r2 0/0, r3 1/4 (ladder row overlap), r4 0/6. Polish as ranking#17 to #22 (#21 core). Initiative part collective-stack / P4 done.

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
Merged 2026-12-02 08:12 UTC PR #24. Another mod or agent opens and governs its own ranking through C3 as the page does, and reopening the same frame returns the same ranking (F-API-1, D5; unblocks triage S275); plus upkeep #21 #14 #11 #10 #9 #6 and polish #17 #19. Builder claude, reviewer codex (+ Claude user-sim beside: ACCEPTED); r1 0/1 approve. ~2.5 h in flight (DELIVERED in the PR body only: 90 min unseen). Polish -> issues (P1.1 and five user-sim notes).

### S280: ranking upkeep (S249, S271, S276 polish)

Sketched 2026-12-02 by Deputy Scissors. Upkeep lane: exempt from the size rule; every open issue is polish. Builder claude, reviewer codex. It runs now so that ranking's page is clear before it adopts the capability demo replay (collective-stack P15, attitudes S278), which drops the D13 known limit.
Issues (each issue's check; `Fixes #n` in the PR body): #30, #29, #28, #27, #26, #25 (S276), #22, #20, #18 (S271), #13, #12, #8, #7 (S249). Close one already fixed on `main` with the commit that fixed it.
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt, never hand-edited), `tests/`, `design/` only for wording. Interfaces: none changed (C1 calls as they are).
Constraints: keep the page's look as S271 left it (Drift for ranking is a later slice); no new capability calls.
Merged 2026-12-02 PR #32 (10:11Z). Ranking's page polish from S249, S271, S276: short voice labels, entries sorted by number, page and API edge cases. Closed 13 issues; leftover polish #33. Builder claude, reviewer codex (Codex user-sim); r1 1/3 (F1.1 voice label), r2 0/4 approve. Accepted: pair id after a reload (TECHNICAL 314-317). ~1.7 h in flight.

### S284: ranking's one-click demo runs from its own page (drop the D13 known limit)

Sketched 2026-12-02 by Deputy Scissors. Builder codex, reviewer claude. Collective-stack P15 is done (attitudes S278, #41): C1 `api.replay(space, name, item, value)` lets the capability that made an item replay its recorded cassette into a space with no live attitude, in its own declared roles and kinds, stamped `recorded`. The ledger: "ranking ... drop the D13 known limit once P15 is done".
Outcomes:
1. On ranking's own page, in a space with no live attitude, one click runs the demo: the recorded role voices appear in ranking's view, with no visit to the attitudes page.
2. In a space that holds a live attitude, the button says why it cannot run there and offers the attitudes-page path that still works (the owner marks a demo space).
3. Refusals from attitudes (`not_granted`, role not enabled, live attitude present) show a readable message, not a code.
4. design/TECHNICAL.md drops the D13 / attitudes#31 known-limit paragraph and says how the demo runs; the page tests and a contract test against attitudes main cover the call.
Ranking's leftover polish #33 rides along only where cheap.
Touches: `logic/`, `ui-src/`, `ui/` (rebuilt), `tests/`, `design/`. Interface: consumes C1 `api.replay` (attitudes main); no change to ranking's own interface.
Constraints: no attitudes edits; the cassette format stays C1's replay format.

Digest: S284 merged 2026-12-02 12:33 UTC (ranking#35, rebase 89cc08cc). One click on ranking's own page runs the recorded film demo (C3 run-demo per D001, open to every caller; subjects, then C1 replay, then frame/include; resumes after an owner replay); refusals name the demo space and switch to it. D13 known limit dropped; first use of a space still needs Attitudes-page grants (D001 limit). Builder codex, reviewer claude; BLOCKED r0 -> D001 (rung 2); r1 2/7, r2 0/6 approve. Polish #36. In flight 10:15-12:33 UTC (~2.3 h).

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

S301 done 2026-12-03 (ranking#47, rebase 05d9576d): a person sees the ranking page at parity with the design comparison: ladder with an opened row that keeps a full desktop row, per-author columns, this-or-that card. Builder Codex, reviewer Claude, 6 rounds (6/9, 1/8, 1/10, 0/1 + deputy compare D4.1-D4.4, 1/0, 0/1); cut S301 r3 F3.1 (Rock); polish ranking#48-#51, #53. In flight ~2026-12-02 evening to 12-03 08:15 UTC.

### S318 ranking upkeep: ids pinned, S301 polish (upkeep lane)

Sketched 2026-12-03 12:50 UTC by Deputy Scissors. Upkeep lane; exempt from the size rule. Builder codex, reviewer claude. `deputy compares`: the ladder, an opened row, Inspection and Pending drafts, at 375 and 1280 px, against the S301 shots (the page has no other design).
Outcomes (each issue's check):
1. #54 (core): each `design/FUNCTIONAL` id that has behaviour is named by the test that checks it; each with no behaviour behind it is listed in the PR body with why. Fixes #54.
2. #53: a click anywhere on a ladder row, its place number included, opens it. Fixes #53.
3. #50: reopening a ranking keeps the names of known pairs; Pending drafts and inspections never fall back to "pair N". Fixes #50.
4. #48, #49: no table scrolls sideways at 1280 px, and none breaks one letter per line at 375 px (one general `.kit-table-scroll` rule, not local ones). Fixes #48, #49.
5. #51: the duplicate contrast regex and the small P3.10 items are gone. Fixes #51.
Touches: `ui-src/` (App, styles), `ui/` (rebuilt), tests. No interface changes; no other ranking slice in flight.
Constraints: no rule changes; the ids reported as not built come back to the deputy.
spec-check: not run (no spec text changes).
Done 2026-12-03 13:00 UTC (ranking#57, rebase). Digest: every design/FUNCTIONAL id with behaviour is named by the test that checks it (F-AGT-2, F-AGT-6 not built: MCP toolset waits for VISION step 4); a click anywhere on a ladder row opens it; pair names hold within a session; tables never break inside a word at any width and scroll in their box below 1100 px. Builder Codex (rule 3 override, weekly usage), reviewer Claude r1 3/6, then deputy checks (D1.1 mid-word breaks); 2 answer rounds, ~1 h in flight. Accepted risk: pair names after reload (S280 limit).

### S327 ranking: a ladder you can read and act on (places move, rows open, retract here, the criterion on the card, dark scheme)
Sketched 2026-12-04 03:05 UTC by Deputy Scissors. Builder Codex (rule 3), reviewer Claude. Issues: #38, #40, #41, #42, #37 (ui-parity; S301 era: the build team closes any one already fixed on main with the commit that fixed it).
1. #38: when a preference changes the order, the ladder's rows move to their new places with a visible motion and show how far they moved (up n / down n); under reduced motion they jump with no animation. F-SHW-K1. Fixes #38.
2. #40: clicking or pressing Enter on a ladder row opens that entry's body and the preferences behind its place. F-SHW-K1. Fixes #40.
3. #41: an author retracts their own preference, tier or stated prior from the page, beside each one, and the order forgets it. F-PRF-3. Fixes #41.
4. #42: the this-or-that card asks the criterion ("Which is higher on <criterion>?") and can show each entry's body. Fixes #42.
5. #37: the page follows the attitudes kit's dark scheme and reduced motion like attitudes main (kit copy equal to attitudes main). Fixes #37.
- Touches: ui-src/ (page, tests), ui/ (rebuilt), logic only where retract needs a call the page lacks. Interfaces: C3 and every record other mods import stay as on main (triage imports them); a new call is additive.
- Leaves out: #39 per-author columns (F-SHW-K3), #43 (needs a spec rule), F-AGT-2/6 (#58, Later).
- `deputy compares` the ladder (before and after a preference), an opened row and the card at 375 and 1280, light and dark, against the ranking demos named in the issues.

Done 2026-12-04 (PR #60, 2dff2bf6): the ladder's rows move to their new places with 'Up n / Down n' (instantly under reduced motion), a row opens its body and the preferences behind its place, the card asks 'Which is higher on <criterion>?' with each body, and the page follows the kit's dark scheme. Outcome 3 (#41 retract) cut: waits on attitudes#85. Builder Codex, reviewer Claude, 1 round (0/3) + deputy compare; 2 BLOCKED questions ruled by the deputy. About 45 min in flight.

### S330 ranking: see where each author disagrees (per-author columns beside the group's order)
Sketched 2026-12-04 04:15 UTC by Deputy Scissors. Builder Codex (rule 3), reviewer Claude. Issue: #39 (F-SHW-K3).
1. Beside the group's ladder, each author whose voice counts under the lens has their own order as a column, with a line joining the same entry across columns, so a disagreement reads as crossing lines. F-SHW-K3. Fixes #39.
2. Changing the lens changes which authors' columns show; an author with no preference yet gets no column and a one-line note.
3. At 375 px the columns scroll sideways inside their panel (the page does not), and the lines stay attached to their entries; with reduced motion nothing animates. Dark scheme as the kit.
- Touches: ui-src/ (page, tests), ui/ (rebuilt); logic only if the page lacks a per-author order read (additive, through C3). Interfaces: every record other mods import stays as on main.
- Leaves out: #41 (waits on attitudes S329), #43 (needs a spec rule), F-AGT-2/6 (#58).
- `deputy compares` the ladder with columns at 375 and 1280, light and dark, against the S327 shots (scratchpad s327/).

Done 2026-12-04 (PR #62, d16ecc0e): beside the group's order, one column per counted author, lines joining the same entry across columns so disagreements cross; scrolls sideways at 375; empty-author note. Builder Codex, reviewer Claude, 2 rounds (2/6, 0/4) + deputy compare. ~1.1 h in flight. Polish -> #63.

### S337 ranking: retract your own preference, tier or prior from the page (link to Attitudes), plus S330 polish
Sketched 2026-12-04 07:00 UTC by Deputy Scissors. Builder Codex (rule 3: S334 and S336 are Claude), reviewer Claude. Issues: #41 (unblocked by attitudes S329, PR attitudes#87), #63 (upkeep). Smaller than the size rule: a parity follow-up that the S327 cut left waiting, joined with the open upkeep of the same page.
1. Each of your own preferences, tiers and stated priors on the page (the inspection and the tier board) has a labelled retract link that opens the Attitudes page on that attitude: `?space=<space>&subject=<subject-id>&kind=<kind>` (attitudes design/TECHNICAL.md, the owner-page link line), where it is scrolled to and highlighted with its Retract in reach. After the retract there, the order forgets it, live (F-PRF-3). Rows of other voices have no such link. Fixes #41.
2. #63: a long author label shows its full text on hover; at 1280 px with 3+ authors a scroll hint shows; unplaced entries are not numbered; the heading reads as a sentence. Fixes #63. P2.3 (no line back for an entry the left author does not place) is a design question: leave it, say so in the PR.
3. At 375 px a body URL on the this-or-that card wraps without breaking a word mid-way (#41 comment).
- Touches: ui-src/ (page, tests), ui/ (rebuilt). No logic/ or wit/ change. Interfaces: uses the Attitudes owner-page link as on attitudes main; changes none.
- Constraints: the retract itself happens on the Attitudes page (C1 owner calls are page-only, attitudes TECHNICAL 7); this page never retracts in a person's name. Test the link's query against the attitudes link line, and the live update after a retract on the real programs (watane-dev serve with attitudes).
- `deputy compares` the inspection and tier board with the links at 375 and 1280, light and dark, against the tiering and triage demos named in #41.

Done 2026-12-04 (PR #65, 43c38856): from the page's inspection, tier board and stated priors, a person opens their own current preference, tier or prior on Attitudes with Retract in view; long URLs no longer widen the this-or-that card at 375; author headings read 'Your order'. Builder Codex, reviewer Claude, 2 rounds (3/7, 0/10); user-sim at 375/1280 stood in for the deputy compare. ~2.3 h in flight. Polish -> #66.

### S341 ranking upkeep: S337 polish (#66)
Sketched 2026-12-04 09:25 UTC by Deputy Rock. Builder Codex (rule 3), reviewer Claude. Upkeep lane: exempt from the size rule. Issue: #66 (all *polish*).
1. The S337 page tests check what they claim: the CSS rule reader strips comments and the this-or-that body wraps long words without widening the card; the kind filter of the retract link, the selected ranking's space on board and prior links, and the three-author scroll hint each have a test that fails when that behaviour is removed (#66 P2.1 to P2.4).
2. At 375 px the inspection's "Retract on Attitudes" link is in view without sideways scrolling, its accessible name says "preference" (not "prefer"), and the Inspection card's text points to the per-row links (#66 P2.6 to P2.8).
3. An unplaced entry's chip reads "you: unplaced" (or has no chip), and a long single-word entry title stays inside its this-or-that button at 375 px (#66 P2.9, P2.10).
4. A refresh no longer makes one inspect call per entry when the page can do with fewer, without any change to C3 (#66 P2.5); if it cannot, the PR says why in one line and the issue keeps that item.
- Touches: ui-src/ (page, styles, tests), ui/ (rebuilt). No logic or WIT change; every record other mods import stays as on main.
- PR body: 'Fixes #66' only if every item is done, else 'Refs #66' with the items left.
- `deputy compares` the inspection, tier board and this-or-that card at 375 and 1280 against main (S337 shots).

Done 2026-12-04 (PR #68, fa28f50d): the S337 page tests now fail when their behaviour is removed; at 375 the inspection's Retract link is in view, named 'preference', and the card points to the per-row links; long titles stay in their buttons; an unplaced author reads 'unplaced'. P2.5 stays open on #66 (needs C3 to expose the entry subject). Builder Codex, reviewer Claude, 1 round (0/6); user-sim at 375/1280 stood in for the deputy compare. ~35 min in flight.

### S346 ranking upkeep: what #66 still holds (upkeep lane)
Sketched 2026-12-04 10:50 UTC by Deputy Paper. Builder Codex (rule 3: S344 Codex, S345 Claude), reviewer Claude. Upkeep lane; exempt from the size rule. spec-check: spec-lint only (PASS, warnings only).
Outcomes are each item's check, from #66 (the S337 r2 list and the S341 r1 polish in its comment):
1. Each test the S341 r1 review found unable to fail (P1.1 `.pair-body` wrap, P1.2 the tier and prior links' `kind=`, and the rest it lists) now fails on its mutant.
2. At 375 px the inspection's "Retract on Attitudes" link is in view without sideways scrolling (S337 P2.6).
3. The S337 r2 wording and overflow items the S341 PR body left open are done, or listed with why.
- Touches: ui-src/ + ui/, tests. Interfaces: C3 unchanged; P2.5 (one `api.inspect` per entry) stays open, since removing it needs the entry subject on C3's `Entry`, a change for its own slice.
- `deputy compares` the inspection at 375 and 1280, light and dark, against main.

Done 2026-12-04 (PR #70, 1a72825d): at 375 the Entries list and the ladder stay phone width with long single-word titles and URLs (main overflowed); every Retract on Attitudes link on the ladder and Inspection is in view, light and dark; pair bodies keep their line breaks. Builder Codex, reviewer Claude, 1 round (0/5). User-sim rejected outcome 3 on Tier board/prior overflow that main shares; lead and deputy triaged it to polish (#71). Deputy compare 375/1280 light/dark vs main ok. Polish #71-#74; P1.5 is the C3 limit already on #66. ~30 min in flight.

### S347 ranking upkeep: the S346 polish (#71 to #74) (upkeep lane)
Sketched 2026-12-04 11:25 UTC by Deputy Scissors. Builder Codex (rule 3: S345 Claude, S346 Codex), reviewer Claude. Upkeep lane; exempt from the size rule. No spec change.
Outcomes are each issue's check:
1. #71: at 375 px, with a chosen prior and a long single-word title, the Tier board and the stated priors keep the page at phone width (no sideways scroll), light and dark; a guard test fails when the wrap rules go.
2. #72: the `.pair-body` test fails when a later `white-space` declaration wins.
3. #73: the `you: unplaced` chip list is pinned exactly.
4. #74: inspecting an agent voice no longer points to a Retract link the card does not show; the subtitle reads "you" for the self target.
- Touches: ui-src/ (App.tsx, styles.css, tests), ui/ (rebuilt). Interfaces: C3 unchanged; #66 P2.5 stays open (needs the entry subject on C3's `Entry`).
- PR body: `Fixes #71` to `#74` for each one done.
- `deputy compares` the Tier board, stated priors and Inspection at 375 and 1280, light and dark, against main.

Done 2026-12-04 (PR #76): at 375, with a tier prior and a placed long-titled entry, the Tier board chip wraps its title, tier buttons and Retract link inside its column (main overflowed 120 px); stated-prior titles wrap in their rows; guard tests fail on the wrap mutants; the inspection guidance matches the voice and its rows. Builder Codex, reviewer Claude, r1 2/5, answers checked by the deputy (no r2: mechanical fixes the review spelled out). Polish all done in the answer round. Deputy compare 375/1280 light/dark vs main ok. ~35 min in flight.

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

Done 2026-12-05 (PR #80, rebase e2beeda): a person's coding agent uses ranking as an MCP toolset on watane: it lists rankings, adds entries, reads order/top with certainty, takes next pairs and drafts comparisons the person confirms on attitudes; own-voice calls are refused and write nothing; order-version (exact text, equality only) tells it the order changed. Builder Codex, reviewer Claude, 2 rounds (r1 1/4 F1.1 order-version over the wrong subjects; r2 0/4 approve). In flight 03:17 to 04:30 UTC (~1.2 h). Polish -> #81.

### S379 ranking upkeep: #81 and #66 (upkeep lane)
Sketched 2026-12-05 04:36 UTC by Deputy Paper. Builder Claude (rule 3: S377 Claude, S378 Codex), reviewer Codex. Upkeep: no spec-check (wording items only touch design/TECHNICAL.md's toolset section, which S378 r2 checked).
Outcomes are each issue's check:
1. #81 (core): TECHNICAL names confirmed tiers and stated priors of the chosen kind in what order-version covers; `order_version` reads the index once; `ranking_mark` has a doc comment; the regress test's follow-ups from P2.2 are done; order-version still moves on remove, add, confirmed tier and confirmed/retracted stated prior (tests/regress_S378_version.py stays green).
2. #66 P2.1 to P2.4, P2.6 to P2.10 (polish): each item's test or fix as the issue states; each new test shown red under the mutation the item names. P2.5 (one `api.inspect` per entry) stays open: it needs the entry subject on C3's `Entry`.
- Touches: ranking only: `logic/src/lib.rs`, `tests/`, `design/TECHNICAL.md`, `ui-src/` (App.tsx, styles.css, tests), `ui/` (rebuilt). Interfaces: none change.
- PR body: `Fixes #81`; `#66` stays open with P2.5 only (say so in a comment on it).
- `deputy compares` the Inspection card, pair buttons and place chips at 375 and 1280 against main.
Done 2026-12-05 05:35 UTC, merged as 8e307991 (#83). order-version's cases are named in TECHNICAL and tested (retraction included); the Inspection button reads 'Read history on Attitudes'; each #66 page fix is red under its mutation. Fixes #81; #66 open for P2.5 (needs C3 Entry subject). Builder Claude, reviewer Codex, 1 round (r1 0/0). Deputy compared Inspection 1280: label only. Gate 3 min 28 s. About 1 h in flight.

### S395 ranking: shared kit back in sync, S337 polish (upkeep lane; #66)
Sketched 2026-12-05 11:55 UTC by Deputy Rock. Builder Codex (rule 3: S393 Codex, S394 Claude; the kit sync is a guard), reviewer Claude. Upkeep: exempt from the size rule; no spec-check (no requirement changes). Protects: guard (1), polish (2, 3).
1. guard: ranking's copy of the shared UI kit matches attitudes main (attitudes S387, 4e2ba24c, changed it at 08:23 UTC), so the kit check and the gate pass on main and on the next PR.
2. polish: the S337 tests check what they say: comments stripped before the CSS rule match, the kind filter in retractForItem, the selected ranking's space in board and prior links, the many-authors scroll hint (#66 P2.1 to P2.4).
3. polish: the page reads right at 375 px: the retract link in view without sideways scroll, "preference" in the aria label, the Inspection card points to the per-row links, an unplaced entry's chip says so, a long title wraps in its this-or-that button (#66 P2.6 to P2.10).
- Touches: ui-src/src (kit copy, App, styles, tests), ui/ (built). Interfaces: none change. Leaves out #66 P2.5 (the Entry subject, a C3 change: Door C, later). PR: Refs #66 (P2.5 stays open), or move P2.5 to its own issue and Fixes #66.
- `deputy compares` the ranking page at 375 and 1280 px against main.
Done 2026-12-05 12:50 UTC, merged as 69f33a33 (#85). The shared kit is back in sync with attitudes 4e2ba24c and #66's polish is pinned by tests; the page itself is unchanged. Builder Codex, reviewer Claude, 1 round (0/1). About 1.5 h in flight. Leftover: #86 (polish).

### S478 ranking upkeep: the s249 importer gate, and S395/S337 polish
Sketched 2026-12-12 by Deputy Paper. Upkeep lane (size rule exempt; #101 and #91 guard main: every PR's gate is red). Builder Codex, reviewer Claude.
1. The gate's s249 importer step goes green and stays green when attitudes or agentic-harness main moves: the test builds its consumer against a pinned attitudes release or commit, and the fixture's agent WIT copy declares the `watane:host` version agentic-harness ships (0.2.0), refreshed from it, not hand-edited (#101, #91, guard).
2. A 60-character unbroken title in the Top card's "Your order" list keeps the page at 375 px with no horizontal scroll (the review's red test `regress_S395_own_order_title_fits_phone`) (#86, polish).
3. The S337 r2 polish P2.1 to P2.10, each as its issue says; P2.1's selector helper reads the real rule, so the "no word split" check can fail (#66, polish).
- Touches: the s249 importer test and `tests/fixtures/consumer` (its agent `wit/deps`), `ui-src/src/App.tsx` and its CSS, `ui-src/src/S337_url.test.ts` and the files #66 names. Interfaces: none changed.
- Constraints: no change to ranking's own WIT or behaviour beyond #86's CSS. PR body `Fixes #101`, `Fixes #91`, `Fixes #86`, `Fixes #66` (`Refs` for any P2.x left, commented on #66). Ranking merges by hand if auto-merge is off. After merge, rerun the held sync PR ranking#90.

Done 2026-12-12 (PR #103, ee43d376 rebase; Fixes #101, #91, #86; Refs #66, P2.5 open). Digest: upkeep: the gate's s249 importer and every e2e script build against exact pinned, compatible attitudes and agent commits (WIT unchanged; the 0.2.0 move is M3d), so a provider main moving no longer reddens every PR; a long title in "Your order" keeps the phone page at 375 px. Builder Codex (one BLOCKED, ruled: pin), reviewer Claude: r1 1/3, F1.1 (PR text) regraded to polish and fixed by the deputy. Polish #104. In flight 2026-12-12 20:08Z to 21:05Z.

### S484 ranking upkeep: S478 and S337 polish (ranking#104, ranking#66)
Sketched 2026-12-13 by Deputy Rock. Upkeep lane: the main line (M3d) waits on attitudes M3a, which waits on agentic-harness S480; no slice in flight touches ranking. Builder Codex, reviewer Claude. Exempt from the size rule (upkeep).
1. Each item of ranking#104 (P1.1 to P1.3 and the "Inspect a pair" width follow-up) is fixed with a test that fails without the fix where a test can pin it; the 375 px page no longer widens on a long unbroken pair title (*polish*).
2. Each item of ranking#66 (P2.1 to P2.10) is fixed or, for P2.5 (one `api.inspect` per entry), left as the accepted limit it is, said so in the PR; the test-strength items (P2.1 to P2.4) are fixed first, since they leave existing checks hollow (*polish*).
- Touches: `ui-src/src/` (App.tsx, styles.css, tests), `tests/` (role_e2e.py, demo_e2e.py, toolset_e2e.py), `scripts/check-copies.py`. Interfaces: none (no C3 or C1 change, no version bump).
- Constraints: the hold binds (no new work on host streams, `https-stream`, host durable requests, or timers used to poll). No change to the role call (M3d's). `deputy compares` the narrow-screen fixes against design/ where a design exists. PR body: `Fixes #104`, `Fixes #66` only when every item is done; else `Refs` and a comment with what is left.
- spec-check: not run; no spec document changes (upkeep).
- Done 2026-12-13 (ranking#106, 3a4c3873): a long answered-pair title no longer widens the phone page; the pinned-commit and copy checks fail when they should (Fixes #104, Refs #66: P2.5 stays the accepted C3 limit). Builder Codex, reviewer Claude; 1 round (r1 0/3, approve). ~1 h in flight. Polish left: #107.

### S488 ranking upkeep: S484 and S337 polish (ranking#107, ranking#66)
Sketched 2026-12-13 by Deputy Paper. Upkeep lane, *polish*: ranking's main line (async-first M3d) is not ready, and no slice is in flight here. Builder Codex, reviewer Claude. Exempt from the size rule (upkeep). Ranking merges by hand.
1. Each item of ranking#107 (P1.1 to P1.3) is done: `scripts/check-copies.py` fails when the set of `.wit` files in a pinned copy differs from its keys; the S484 test asserts no `white-space: nowrap` on the button; a test pins that `main()` runs the importer check.
2. Each item of ranking#66 (P2.1 to P2.4 and P2.7 to P2.10) is done with a test that fails without it; P2.6 (the retract link at 375 px is in view without scrolling sideways) is done or closed with why; P2.5 stays a recorded limit (no C3 change).
- Touches: `scripts/check-copies.py` and its tests, `ui-src/src/` (`App.tsx`, `styles.css`, their tests). Interfaces: none; no C3 change.
- Constraints: the hold binds (no new work on host streams, host durable requests or timers used to poll). PR body `Fixes #107`, `Fixes #66` only when every item is done; else `Refs` and a comment naming the open items.
- spec-check: not run; no spec document changes (upkeep).
Done 2026-12-13 (PR #109, 7ec72976 rebase; Fixes #107, #66). Digest: upkeep: the importer check refuses any added, removed or moved WIT file in every pinned copy; the S337/S484 page polish is pinned by tests; P2.5 is a recorded limit (TECHNICAL 6). Builder Codex, reviewer Claude, 2 rounds (r1 1/6, r2 0/3 approve). In flight ~1 h. Polish #110. #66 P2.6 accepted as checked by hand.

### Initiative part: async-first / M3d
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

Initiative part: async-first / M3d: done (S499, ranking#112, 1c5b115a, 2026-12-13).

Digest: a comparer agent's turn is one awaited `role-turn` (optional caller-named pair, typed failure: attitudes' refused/unavailable/failed plus role-not-in-frame, no-pair); the page makes one call and shows which failure; every ranking API call is async on watane:host@0.2.0; order and scores identical to main. Builder Codex (thread 6b1ecd61-43d8), reviewer Claude: deputy F0.1, r1 0/8 approve (validator RETURN polish, adversary not run (no boundaries), user-sim REJECTED on R1 only). Accepted R1-R3. Merged --rebase 1c5b115a 2026-12-13 ~18:40 UTC, ~1.7 h in flight.

### S504 ranking upkeep: S499 and S488 follow-ups (#113, #110)
Sketched 2026-12-13 by Deputy Scissors. Upkeep lane (size rule exempt): ranking has no slice in flight and two open upkeep issues. Builder Codex, reviewer Claude.
1. Triage's exact path is pinned: the consumer fixture calls `role-turn`, one success and one `role-not-in-frame`, from `role_e2e.py`; a real pair from a second ranking gives `no-pair` (#113 P1.1, P1.2; core).
2. When the demo's agent turn fails, Alice still sees the seeded ranking selected and refreshed, with the typed failure in her words (and, for `refused`, how to enable the comparer on Attitudes); the page tests pin the refresh after a turn (#113 P1.4, P1.5; core).
3. `changes::order_changed` errors are propagated, not discarded (#113 P1.3); ranking's own scripted fixture is dropped, per the S499 P1.7 ruling, with check.sh, TECHNICAL and this plan's old wording following (#113 P1.7).
4. TECHNICAL 5 to 7 and FUNCTIONAL carry R1 to R3 as known limits, "an unknown ranking is `failed`", and the P1.8 doc fixes (#113 R1-R3, P1.6, P1.8; polish).
5. The test-strength fixes of the S488 r2 review hold: P2.1 to P2.3 (#110; polish).
- Touches: `logic/`, `tests/`, `ui-src/`, `scripts/test_check_copies.py`, `check.sh`, `wit/world.wit` (comment only), `design/TECHNICAL.md`, `FUNCTIONAL.md`. Interfaces: Cr-async unchanged in shape; the scripted fixture leaves (nobody builds on it: the 2026-12-13 C1-async text has triage script through attitudes).
- Constraints: each issue's text is its check; close one already fixed on main with the commit. PR body: `Fixes #113 #110` (Refs for any left in part; the `turn-dropped` probe waits on attitudes#132 and stays a known limit, so #113 closes without it). `deputy compares` for the page change in outcome 2 where design/ shows it.
Done 2026-12-14 (PR #115, squash; builder Codex, reviewer Claude, 2 rounds: 2/8, 0/2). Digest: page refresh retries once on a ranking-index conflict or a joined caller; event emits moved after saves (F1.1, F1.2). r2 A2.1 (demo role turn conflicts with the page refresh, R3 kind) ruled not accepted but not holding the merge: #116 (core). Polish P2.1 P2.2 P1.4: #117. ~3 h in flight.

### S508 ranking upkeep: the demo's role turn counts the agent's preference (#116, #117)
Upkeep lane. Issues: #116 (core: S504 r2 A2.1), then #117 (polish). Smaller than the size rule: it fixes the showcase demo's main path, which fails on every first click today.
1. Alice clicks the demo: the role turn returns the attitude id with no `conflict` banner, and `api.order` counts the agent's preference (#116; the reviewer's red test in #116 first, on the real host). AF2 demo.
2. A refused role turn still shows the refused guidance, never a raw host error (#116, S504 outcome 2).
3. Each item of #117 holds as its issue states it, or the PR says which it leaves and why (`Refs`).
- Touches: this repository only (`ui-src/`, `tests/`, `design/TECHNICAL.md` R3 line, `factory/tasks/`). Interfaces: none changed.
- Constraints: no index coordination in `logic/` unless the page-side fix cannot hold outcome 1 (then `BLOCKED S508` with options); no change to attitudes.
- Protects: core (#116), polish (#117).
Done 2026-12-14 (PR #119, rebase, 25fc027e; builder Codex, reviewer Claude, 1 round: 0/7). Digest: the demo and manual role turns wait for the page's active refresh; the agent's prefer is counted on the real host; #117 polish done. Closed #116 #117. R3 (overlapping raw API callers conflict) stays. Polish: #120. ~1.5 h in flight.

### S513 ranking upkeep: S508 follow-ups (#120)
Upkeep lane (polish). Exempt from the size rule (upkeep). Sketched without own spec-check (polish only; one TECHNICAL line).
1. Each item of #120 holds as its issue states it (P1.1 R3 line in design/TECHNICAL.md names the attitude a conflicting turn leaves uncounted; P1.2 to P1.4 test assertions and the `.trim()` in App.tsx; P1.5 where cheap), or the PR says which it leaves and why (`Refs #120`).
2. The gate and the page's tests pass; no behaviour a person sees changes beyond P1.5.
- Touches: this repository only (`design/TECHNICAL.md`, `ui-src/` tests and App.tsx, `factory/tasks/`). Interfaces: none changed.
- Protects: polish (#120).
Done 2026-12-14 (PR #122, rebase, 9e90d58d; builder Codex, reviewer Claude, 2 rounds: 1/3, 0/0). Digest: a manual role turn after a failed event refresh is counted and shows no stale error; the demo test pins the comparison's direction; TECHNICAL R3 names the uncounted attitude. Fixes #120. Follow-ups: #123, #124. About 1 h in flight.

### S544: two people read one ranking at once without a conflict (upkeep; #131, #130, #124, #123)
Upkeep lane for ranking. Sketched 2026-12-15 by Deputy Rock, without a spec-check (upkeep). #131 is the core item: triage S538 accepted R3.2 and keeps a probe (`tests/regress_S538_concurrent_get.py` in triage) that waits for it. Builder Codex, reviewer Claude; no adversary (`boundaries` is empty).

1. #131: a read (the `api.get` path, `declare`, any call that only reads) writes no `ranking-index` state, so two overlapping reads on host 0.2.0 both succeed; a regression test runs two concurrent reads right after an add and sees no `conflict`. Writes that must happen keep their meaning and move to the call that changes the ranking.
2. #130: a closed page connection drops a role turn as FUNCTIONAL and TECHNICAL say, with the turn-drop test the issue names.
3. #124, #123: the page polish the issues describe (the stale alert after a second event joins a failing refresh; friendlyError's prefix and the question-phrased criterion), where cheap.
- Touches: `logic/src/` (the read path and the index), the page (`ui-src/` or its source), `tests/`, `design/TECHNICAL.md` where it states what a read writes. Interfaces: none changed (Cr-async stays as it is).
- Protects: *core* (#131), *polish* (#130 #124 #123). PR body: `Fixes` for each issue fully done, `Refs` for one done in part. Tell triage's probe owner on the PR when #131 holds (triage R3.2 can then be retired).
- Done 2026-12-15 (PR #134, rebase 3f13e422; builder Codex, reviewer Claude, 4 rounds: r1 1/7, r2 1/5, r3 1/2, r4 0/2; adversary not run (no boundaries), user-sim ACCEPTED r3; about 6 h from PR to merge, gate 7.5 min). Digest: two people read one ranking at once without a conflict; a role turn commits its pair link before the awaited attitudes call and retries a conflict a bounded number of times; the turn-dropped probe no longer deadlocks (12/12). Accepted R1.1 R1.2; parallel create-entry conflict = known limit (TECHNICAL 9). Leftovers #136.

### S559: ranking upkeep (#138, #136)
Upkeep lane. Sketched 2026-12-16 by Deputy Paper, without a spec-check (upkeep: each item is its issue's own check). Builder Codex, reviewer Claude.
1. Core first: #138. Reproduce on a served preview that keeps its data across many boards and imports in one space: triage's imports through ranking stay within its 2 s add budget per item and finish as on a fresh preview (~20 s for 30 items), and a `ranking-index` event conflict neither retries without bound nor stays hidden from the caller. If it does not reproduce, say what was tried and close #138 with that.
2. Then #136: P2.2 (`create-entry` add cost back near main's, where cheap), P4.1, P4.2, and the `tests/prior_e2e.py:20` timeout.
- Touches: ranking `logic/`, `tests/`, its scripts. Interfaces: none changed (triage pins ranking at 3f13e422; a fix that triage needs is a new pin there, not a change to C-ranking).
- Protects: core (#138), else polish.
- PR body: `Fixes #<n>` for each issue fixed, `Refs #<n>` for one fixed in part (comment the parts still open on the issue).
- Done 2026-12-16 (PR #140, rebase 2bada6a0; builder Codex, reviewer Claude, 3 rounds: r1 1/3, r2 1/5, r3 0/3; cut at r2: #138 narrowed to ranking's share, stack-level import cost accepted in design/TECHNICAL 8 until attitudes#199; adversary not run (no boundaries), user-sim ACCEPTED r3). Digest: on a built-up stack ranking no longer floods attitudes with order-changed events (1806 dropped deliveries to 0), and an import still shows a real order change. Leftovers: #141.

### S571: ranking upkeep: slow imports on built-up data (#138, #141, #136)
Upkeep lane. Sketched 2026-12-16 by Deputy Scissors, without a spec-check (upkeep: each item is its issue's own check). Builder Codex, reviewer Claude.
1. Core first (#138): reproduce on a long-lived preview (many boards and imports in one space): an import through ranking stays within TECHNICAL section 8's ceilings (2 s per add, 60 s per import) however much data the space has built up, and a `ranking-index` event conflict never retries without bound. If it does not reproduce, the PR says so with the probe's numbers and leaves the probe as a regression test.
2. #141: record the `ranking-seen` conflict limit in `design/TECHNICAL.md` section 9, and P3.1 to P3.3.
3. #136: P4.1, P4.2, and P2.2 only if cheap.
- Touches: ranking `logic/src` (index coordination), `design/TECHNICAL.md`, `tests/`, `factory/tasks/S559-1.md`. Interfaces: none changed.
- Protects: core (#138), else polish.
- PR body: `Fixes #<n>` for each issue fixed, `Refs #<n>` for one fixed in part (comment the parts still open on the issue).
- Done 2026-12-16 (PR #144, rebase 657fb112; builder Codex, reviewer Claude; 2 rounds: r1 2/3 (user-sim REJECTED outcome 1: the probe was too light), r2 0/5; adversary not run (boundaries empty); about 1.5 h in flight). Digest: an import's growth with data stored across spaces is measured (about 2 to 3.3 s per triage-sized space, past 60 s at about 18 spaces), recorded as the accepted stack-level limit waiting on attitudes#199, and a kept slow probe fails if it gets worse. #141 closed; Refs #138, #136. Polish #145.

### S594: ranking re-reads only the spaces that changed (initiative collective-stack, part P32)
Sketched 2026-12-19 (Deputy Scissors). Initiative part: collective-stack / P32, ready 2026-12-19 (ledger https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md, story ST14, contract C1-SP; builds on P30, done 2026-12-19 in attitudes#212). Builder Codex, reviewer Claude; adversary on C1-SP use (the handler must never act on, store or emit anything about a space the caller may not read). Spec-check skipped: the decompose consults read this handler and its TECHNICAL section; the first task brings TECHNICAL to C1-SP before code.
Story ST14, verbatim: "Alice imports a 30-item backlog into triage on an app she has used for weeks (16 or more spaces with boards and imports), and it finishes about as fast as on a fresh app: work in her other spaces does not slow it". Demo (later, triage P29): triage's import page on a built-up preview.
Contract C1-SP, verbatim from the ledger: "C1 change, need level (attitudes designs it): a checked read tells the caller which of the spaces it may read changed since its last marker; never a space it may not read; an unknown or too-old marker answers \"re-read everything\". The bare `changed` event is unchanged." Contract tests: "owned by attitudes: a changed readable space is never omitted, also when writes coalesce; an unreadable space is never reported; an unknown or old marker answers re-read all". As built by S590 (attitudes#212, ed09c9d2): `api.changed-spaces: async func(marker: option<string>) -> result<change-set, string>`, `change-set { marker, spaces, reread-all }`, attitudes design/store/TECHNICAL.md 7 (:436-456).
Ledger part, verbatim: "ranking scopes its handling of `changed` to the readable spaces that changed (C1-SP), with the same fallback; C3 unchanged; retire the TECHNICAL 8 slope limit once the ST14 demo holds"
1. On C1's `changed`, ranking calls `changed-spaces` with its stored marker and re-reads only the spaces it names; on `reread-all` (or a failed read) it falls back to today's full walk. A write into one space in a home with 16+ other spaces costs ranking's handler work in proportion to that one space (a slow test with a stated tolerance, beside the full-walk case).
2. Same answers with and without scoping: orders and the `order-changed` events (C3 unchanged) are the same as with the full walk, over a run of writes across several spaces, including coalesced writes and an unknown or old marker.
3. The marker is kept per capability in host state; a lost, malformed or old marker only costs one full walk, never a missed change.
4. ranking runs attitudes' C1-SP contract tests against the real attitudes build, and its own C1 suite stays green.
- Touches: ranking `logic/src/lib.rs` (`changed` handler, :1301, `ranking-seen` marks), the C1 contract test wiring, `design/TECHNICAL.md` (:229-235, and the slope limit at :355-360, which it rewords to cite this part; it is retired only once P29's demo holds).
- Leaves out: any change to C1, C1-SP or attitudes; the triage demo and regression (P29).
- Protects: core (no missed change after scoping).
- PR body: Refs the ST14 issue if any; on merge the deputy writes done on this part's line.
- Done 2026-12-19 (PR #147, rebase d51dbb01; builder Codex, reviewer Claude; 2 rounds: r1 4/5, r2 0/4 approve; adversary not run (boundaries empty; read authority is attitudes' and the host's, checked by the deputy); user-sim ACCEPTED: 0 misses in 10 races, revoke and re-grant, main-to-head upgrade). Digest: ranking re-reads only the spaces C1-SP says changed, with a marker that is held, never advanced past a missed change; attitudes' C1-SP contract suite runs in the gate. Polish left in #148. Initiative part collective-stack / P32: done.

### S599: people first in ranking: a person's relations and pins hold over the agents' order (Initiative part: dogfood-triage / K1a) — done
Main line (dogfood-triage is the main line until the first real triage session, target Wed 2026-12-23; the human, ledger Intent). Sketched 2026-12-19 ~18:30 UTC by Deputy Scissors. Builder Codex, reviewer Claude. No spec-check of its own: the decompose round 1 consults (ranking, rating, triage, attitudes) read the owning sections; the first task writes the new requirement ids. Urgent: the ledger marks DT3 at risk for the 22nd if K1a is not merged by about Mon 21. The adversary runs if the diff touches design/TECHNICAL.md section 10's files (a person's statement now outranks agents).
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/dogfood-triage.md. Story, verbatim:
| 4 | DT3: Merlijn drags two items and pins a top item; the order is the agents' order with the fewest moves keeping his relations, the pin stays first while agents work, his score replaces the agents' on that cell, strong agent disagreement shows as a worklist question; people-first is the board's default lens | triage's page, Attitudes to confirm | K1 (ranking), R1 (rating), A1 (attitudes lens name and switch), T3 (triage) | agreed; K1a, R1, A1 ready now (beside DT1: no shared part); T3 after K1a, R1, T1 |
Part, verbatim:
| DT3 | ranking | K1a: a pin statement; the people-first order (the agents' order changed by the fewest moves that keep every relation and pin a person states), order-free and deterministic; the lens on order, top-k (pinned and fixed entries read sure) and standings through the interface; contract tests | V3 "the group's order folds them under a lens"; V1 "Relative is easier than absolute"; V2 "Order-free"; V5 "Top-k with confidence"; V7 "Interface first" | none | no | ready | |
Contract, verbatim (the ledger is its one home):
| C-pf-rank | ranking | triage | Through ranking's interface a reader can ask for a ranking's order, top k and standings under a people-first lens. That order is the order the agents' preferences and the chosen prior give, changed by the fewest moves that keep every relation a person currently states. Each preference a person states is one such relation and nothing more: two entries reordered move only relative to each other. A person can pin and unpin an entry. A pinned entry stands above every unpinned entry, no entry goes above it, an entry added later lands below it, and pinned entries keep the person's own order among themselves. The order does not depend on the order the statements arrived in. A pinned entry, and one whose place the person's relations fix, reads as sure in the top k. When the agents' preferences contradict a person's relation or pin with high confidence, that person's worklist offers the statement as a question; it counts until retracted. A retracted relation or pin stops counting. Callers that do not ask for this lens see the same order as before. | ranking: a new people-first suite (two-item reorder, pin with a new entry, pins among themselves, arrival order, disagreement row, retraction); its core suite unchanged; an end-to-end run with a pin holding while comparers work | agreed 2026-12-18 (round 1, ranking and triage) |
| C-pf-lens | attitudes | ranking, rating, triage | A reader can choose a "people first" lens; each aggregate reports it as the lens it used; what precedence means is that capability's own aggregate; the shared lens switch offers it, alike on every page that asks; compiled consumers keep linking. | attitudes-agg (the lens named in results), a ui-kit page test for the switch | agreed 2026-12-18 (round 1, attitudes; ranking and rating need it only for their pages) |

Outcomes:
1. A person reorders two entries an agents' order placed: under the people-first lens only those two move relative to each other; every other entry keeps its agents' place (C-pf-rank, new F ids).
2. A person pins an entry: it stands above every unpinned entry while comparers keep working, an entry added later lands below it, pinned entries keep the person's own order; unpinning or retracting a relation stops it counting (C-pf-rank).
3. The order is the same whatever order the statements arrived in; a pinned entry, and one whose place the person's relations fix, reads sure in the top k and in standings (C-pf-rank).
4. When the agents' preferences contradict a person's relation or pin with high confidence, that person's worklist offers the statement as a question; it counts until retracted. Callers that do not ask for the lens see the same order as before (C-pf-rank).
5. The people-first suite the contract names passes, the core suite is unchanged, and an end-to-end run on the real programs has a pin hold while comparers work.

- Touches: ranking `logic/`, `wit/` (C3: an additive minor version: the pin statement and the people-first lens on order, top-k and standings), `ui-src/`/`ui/` only if the page offers the lens, tests, `design/FUNCTIONAL.md`, `design/TECHNICAL.md`. Interfaces: C3 additive (consumer: triage T3).
- Constraints: one person is enough for the 23rd: two people whose relations conflict or cycle break deterministically and the order is marked split (ledger open question, proposed; the deputy takes it). The confirm step (K1c, A2) and the shared lens switch (A1) are not in this slice; a person's statement counts as attitudes stores it today. Leaves out K1b.
- Done 2026-12-20 (ranking#151, 5ee944a7): under ranking's people-first lens a person's relations and pins hold over the agents' order with fewest moves, order-free; strong agent disagreement is a worklist question to that person. Builder Codex, reviewer Claude, 4 rounds (2/8, 0/6, 1/3, 0/4); cut at r3 (F3.1 tie-break best-effort within budget, ranking#152). ~15 h in flight. Polish #153 to #155.

### S605: ranking's page shows a person's pins and the people-first order (Initiative part: dogfood-triage / K1b: done)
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
Digest: a person sees their pins and the people-first order on ranking's page, pins and unpins an entry, and gets a review question when agents strongly disagree with a pin. Builder Codex, reviewer Claude; r1 3/3, r2 1/6, r3 1/3 (stalled, cut), r4 0/2 approve. Merged c0e0ddc0 2026-12-20. Polish #159-#163; risk record #164; R1.2 #158.

<!-- moved from PLAN.md 2026-12-21 by Deputy Scissors: async-first M3d2, S534 (done 2026-12-15) and the M3d entry (done) -->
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

### S617: ranking upkeep: no caller reads a person's review through "self", and the core follow-ups of S594 and S599 (#158, #148, #152; polish #153-#155, #159-#164) — done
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
- Done 2026-12-21 (PR #166, rebase 8ccdd353; builder Codex, reviewer Claude; 2 rounds: r1 1/5, r2 0/0; adversary BREACHED(4) at r1 = R1.1 accepted (a C3 caller reads the person's self rows through inspect of a ranking/entry/pair, own, standings, pending-drafts, as F-API-1 allows; recorded TECHNICAL 10 item 1), not rerun at r2 (tests only); user-sim ACCEPTED r2; ~2.2 h in flight). Digest: a mod can no longer read the person's review queue or self listing by sending "self"; a storage failure never advances the changed-spaces marker; people-first tie-break holds on large boards; 12 issues closed (#148, #152-#155, #158-#164).

### S627: what a person states on ranking counts at once, and other mods can state too (Initiative part: dogfood-triage / K3, done)
Main line (story DT3). Sketched 2026-12-26 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs: it changes who may state (design/TECHNICAL.md 10). No spec-check of its own: a consult read the owning sections; what it found is under outcome 7.
Ledger: https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/dogfood-triage.md. Part K3; builds on attitudes A4 (S626, attitudes#237); triage T10 builds on this slice.
Story and demo: Merlijn drags two items and pins one on triage's board, and each counts at once as his, with no confirm on Attitudes. This slice gives triage the ranking calls for that, and does the same on ranking's own page.
Contract C-state (provider attitudes), verbatim: "In a local space, a mod approved to write a kind can state and retract attitudes of that kind as the participant's or as an agent's, as it says, and each counts at once. When it acts for another mod it can name that mod; the participant and every reader see both. The named mod is the caller's word, not checked. Agent statements made for different mods on one subject and kind stay current side by side. An approval given before this exists does not allow statements as the participant's until the participant, told what it means, allows that; what it allowed before still works. A shared space refuses direct statements by mods as today. Existing calls and compiled consumers are unchanged."
Contract C-rank-state (provider: this slice), verbatim: "Another mod states, replaces and retracts a preference, tier, prior or pin through ranking's interface as the person's or as an agent's, as it says; it counts at once and names that mod. A prior needs the creator's consent. Under people first the creator's own prior on an entry counts instead of an agent's. A person's coding agent through the toolset still drafts. Existing draft calls keep working." Contract tests: each statement as person and as agent, replace, retract, creator's prior wins, toolset still drafts, old draft calls.

Outcomes:
1. On ranking's page a preference, tier, prior, pin or unpin counts at once as the person's: the order moves with no visit to Attitudes, the ladder's places swap with the visible motion, and the person can retract it (F-AGT-7, F-PRF-3, F-SHW-K1).
2. Another mod granted ranking's interface states, replaces and retracts each of the four as the person's or as an agent's, as it says; it counts at once. The mod named to attitudes is the caller identity the host gives ranking, never an argument. Two mods' agent statements on one entry or pair are both current (F-AGT-7).
3. A stated prior from another mod counts for the ranking's creator only: in a local space whose creator is this participant, the participant's approval is the consent; anywhere else it is refused and nothing is stored. Under agents and both, current priors combine as tiers do, the lens-weighted mean over voices. Under people first the person's own prior on an entry counts instead of every agent's; with none, the agents' mean is used. Under people, no agent's prior counts. Each read names the value, label and source mod (F-PRF-6).
4. An agent's pin shapes only the agents' own order; a person's pins and relations hold above it, and F-PF-2's promise is about a person's pin. Retracted or muted, it stops counting (F-AGT-7, F-PF-2).
5. A person's coding agent through the toolset still only drafts: `state` from it is refused and nothing is stored. A mod's agent statement with basis assessment counts only when the creator listed that voice as a judge (F-AGT-2, F-AGT-4, F-AGT-6).
6. When attitudes refuses because the participant has not yet let ranking state as them, the call returns that refusal by name and stores nothing, never a silent draft. The page says so and links to the approval on Attitudes. Drafts made before this slice stay listed as pending and confirmable; nobody confirms them for the person (F-AGT-7).
7. design/TECHNICAL.md says what the code does; today sections 2, 4, 6 and 10 still say every such statement is a draft in ranking's voice, only the creator's priors count, and only a pin confirmed into `self` counts. Section 10 gains a Not protected line: a mod granted ranking's interface can state as the person through ranking once ranking may, and ranking does not check that the person acted. A consumer compiled against the current WIT runs unchanged, `"draft"` calls included (F-AGT-7).

- Design (`deputy compares`; the page's existing cards, kit and tokens, no new layout). Who: a person sorting a list who wants each choice to stick. After a choice the notice reads "Counted." with one quiet "Retract" button for that statement; no text tells them to confirm. The tier board and prior texts drop "drafts until confirmed on Attitudes". "Pending drafts" shows only when there are any. When ranking may not state yet: "Ranking can't state as you yet. Allow it on Attitudes, then choose again." with the link. A statement by another mod reads "You, through <mod>" or "<mod>, agent". Works at 375 px and by keyboard.
- Touches: `wit/world.wit`, `wit/deps/attitudes/`, `scripts/check-copies.py`, `logic/src/`, `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md`, `check.sh`, `.github/workflows/factory-ci.yml` (watane pin 0.1.5-rc.9 to the published 0.2.0, Linux archive digest `4c96781a9c88bc3dfa56696dcef1fea3f3130f13dde118fee3573a761cbb9d68`).
- Constraints: additive to C3; how a caller says whose statement it is, is yours to design, as small as it can be and close to attitudes' `state-as`. Until attitudes#237 merges, pin its branch commit; the last commit before merge pins attitudes' `main`. No proof that the person acted, no per-action prompt. F-PF-4's review questions stay as they are. Leaves out: any change in attitudes, rating or triage.
- Done 2026-12-26 (PR #173, rebase 0c5b227e; builder Codex, reviewer Claude; 3 rounds: r1 3/9, r2 2/7, r3 0/5; gate about 13 minutes; 4.3 hours in flight).
Digest: on ranking's page a comparison, tier, prior or pin counts at once, with "Retract"; another mod can state and take back each as you or as its own agent, and is named.

### S634: ranking's page lets the creator trust a mod's agent, and answers where you act (#174, #175, #177, #169) — done
Main line: gaps in F-API-1, F-AGT-4 and F-SHW-K1 that the first weeks of dogfooding meet. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. No spec-check of its own: no requirement changes. The adversary runs: outcome 1 changes which assessments count, and outcome 4 which voices a lens lets through (design/TECHNICAL.md, its security section).
Story: Merlijn lets triage's agent judge his ranking with two presses, compares two items on his phone, and sees "Counted" right where he pressed.

Outcomes:
1. On the page the creator lists a mod's agent voice as a judge, by the mod's name, and takes it back; its assessments count from then on and stop counting after. Only voices that spoke in this ranking are offered, and only the creator can do it (#174, F-AGT-4, F-AGT-7, F-API-1).
2. After a comparison, tier, prior or pin, the notice with its Retract stands by the control that was used, in view at 375 px, and stays until the person's next action. It does not look like a warning. Taking back something that is not there says so (#175, F-AGT-7).
3. The people-first standing row says whether an entry is pinned, for the page and for other mods, as an added field or call that leaves triage's compiled copy working (#169, F-SHW-K1, F-API-1).
4. A lens that names the person and one agent voice counts those two only, never a third mod's agent; a lens whose only voice is muted gives an empty order without an error (#177 P3.5).
5. The other points of #177.

- Design (`deputy compares`; the page's existing cards, frame editor, kit and tokens, no new layout). Who: a person comparing pairs with one thumb. "Counted." with a quiet Retract directly under the pair, in the kit's neutral note style. In the frame editor each mod that spoke reads "<mod>, agent" with two choices, Judge and Mute, that show their state. Works at 375 px and by keyboard; focus stays on the control or moves to the next pair as today.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `wit/` (added field or call only), `tests/`, `design/TECHNICAL.md`.
- Constraints: existing callers of C3 compile and answer as before; outcome 4 changes no lens a known caller builds, and the PR shows that for triage's. Leaves out: any change in triage or attitudes, and the notice for comparisons made by other mods.
- PR body: `Fixes #174`, `Fixes #175`, `Fixes #177`, `Fixes #169`; `Refs` with what is open for one fixed in part.
- Done 2026-12-27 (PR #179, rebase 195f1980; builder Codex, reviewer Claude; 4 rounds: r1 3/10, r2 1/8, r3 1/9, r4 0/8; last gate 9m1s; 7.6 hours from PR to merge). Digest: on ranking's page the creator trusts or mutes a mod's agent by name, sees "Counted" with Retract right by the control that was used, and a quick second press no longer takes a comparison, tier or prior back.

### S635: ranking keeps every agent comparison, stays quick at 40 entries, and leaves finished items out (#176, #180, #181, #182) — done, #176 waits for the mock
Main line: gaps in what the first weeks of dogfooding meet (F-WRK-2, F-AGT-2, F-API-1, F-PAG on the ladder). Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. No spec-check of its own: no requirement changes. The adversary runs only if a read shows a caller more than it could read before (design/TECHNICAL.md, its security section).
Story: Merlijn has 40 items, half of them done. Two agents compare the rest at the same time and every comparison counts; when he places an item in a tier, the page has settled before he looks for the next one.

Outcomes:
1. Two role turns at the same time on one ranking both count. First find which write is refused (ranking's index, attitudes' claim or the session record) and write it in the PR; then fix it there. A turn that was paid for is never thrown away for a conflict, and is never counted twice. If the cause is outside ranking: say so in the PR with the proof, open the issue in that repository, and do what ranking can do safely (#176).
2. An action on the page asks as much of the host at 40 entries as at 10, and at 40 the page has settled in about a second on the CI runner. Two busy tabs at 40 entries get no "too many page calls" (#180).
3. A caller of `next-pairs` can name subjects to leave out. They are in no pair and do not hold up the cover phase, so the remaining entries reach the refining phase; the interface says that one call gives at most 100 pairs (#181).
4. A tier or prior that was stored never reads as not counted when only the refresh fails, and Retract on another row works while a "Counted" notice is locked (#182 P4.4, P4.5).
5. The other points of #182.

- Design (`deputy compares`; the page as it is, no new layout): nothing on the page moves or changes its words, except outcome 4: "Saved; the view could not refresh.", and the pin notice beside Pin's spot, not on it. Works at 375 px and by keyboard.
- Touches: `logic/src/`, `wit/` (added call or field only), `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md`.
- Constraints: existing callers of C3 compile and answer as before; triage's compiled copy keeps working, and uses outcome 3 in its own next slice. The test of #176 is not given a retry. The numbers of outcome 2 come from a kept test or proof that counts calls, not from a one-off run. Leaves out: any change in triage, #138 and the cost across spaces.
- PR body: `Fixes #180`, `Fixes #181`, `Fixes #182`, and `Fixes #176` when its cause is in ranking; `Refs` with what is open otherwise.
- Done 2026-12-27 (PR #184; builder Codex, reviewer Claude; 3 rounds: r1 6/5, r2 2/8, r3 0/9; 6.5 hours from PR to merge). Digest: at 40 entries ranking's page settles within half a second after an action where it took 4 to 6, finished items can be left out of what agents compare, a refused save says so, and a second press on Pin is safe.

### S641: ranking's tests use the repaired agent mock (#176) — done
Upkeep, outside the cap: `main` fails about every second run on this one test. Sketched 2026-12-27 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary does not run: a test pin, no boundary. One line and its proof; nothing else goes along.
Outcome: `tests/role_e2e.py` pins `MOCK_COMMIT = '1b0843a34f35e7d85a48fede5907d140e78e5060'` (civic-tech-pioneer/agentic-harness#395: two role turns that end together are both kept). `tests/regress_S544_role_turn_concurrent_add.py` is unchanged and passes twenty times in a row; every other test that uses the mock passes, and any other place that names the old commit follows.
- Touches: `tests/role_e2e.py` and where the old commit is named. Not `logic/`, `ui-src/` or `wit/`.
- PR body: `Fixes #176`, with the counts of the twenty runs before and after.
- Done 2026-12-27 (PR #190; builder Codex, reviewer Claude; 1 round: r1 0/0; 0.3 hours from PR to merge). Digest: ranking's tests use the repaired agent mock; the test of two agents at once passed 20 of 20 where it failed every tenth time or more.

### S643: ranking says "not saved" where you pressed, and asks half as much of the host (#185, #186) — done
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
- Done 2026-12-28 (PR #189; builder Codex, reviewer Claude; 3 rounds: r1 9/9, r2 1/7, r3 0/9; 4.5 hours from PR to merge). Digest: ranking says "Not saved" beside the control you pressed, Pin stays in place while it saves, another ranking's activity no longer refreshes the page, and a prior that lost its access falls back to none with one line. Leftovers #191.

### S644: Pin never moves under your finger, and opening a ranking asks half as much (#191, #145)
Upkeep, within the cap (after S634, S635 and S643). Sketched 2026-12-28 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary does not run: no boundary changes.
Story: Merlijn unpins Alpha and at once pins Bravo below it. Bravo's button stays where his thumb is, also when Alpha's "Unpinned." goes away.

Outcomes:
1. No control moves because a notice in another row, or its own, appears or clears after a press: pin, unpin, a refused pin, Retract, a comparison (P3.1). Measured at 375 and 1280 px: 0 px for the pressed control and the one below it, from press until two seconds after the reply.
2. A refusal for missing access goes away by itself once the access is back (P3.7). The pin button tells a screen reader that someone else pinned the entry (P3.8).
3. Opening a ranking settles in at most 16 calls at 40 entries; a change to another ranking's title, entries or archive refreshes the sidebar only (P3.6). The kept call-count test covers both, and no change by someone else is missed.
4. The rest of #191 (P3.2 to P3.5, P3.9), of #145, and P4.1 and P4.2 of #136.

- Design (`deputy compares`; the page as it is). Who: a person with one thumb. Hold the place of a notice, or show it where nothing below shifts; do not leave a permanent gap in every row. Works by keyboard; focus stays on the control.
- Touches: `ui-src/`, `ui/`, `logic/src/`, `tests/`, `factory/screenshots/`, `design/TECHNICAL.md`, `AGENTS.md`.
- Constraints: C3 stays as it is. The rules for Retract and the pin notice of S634, S635 and S643 stay. Leaves out: #138 (import cost over stored data), P2.2 of #136, any change in triage or attitudes.
- PR body: `Fixes #191`, `Fixes #145`, `Refs #136`; `Refs` with what is open for one fixed in part.

Digest: ranking#193, a70e1a52, 2026-12-28. Pin stays under the finger while others change the order (0 px in 24 of 24 real-host runs; main moved up to 642 px); a refusal for missing access clears when the access is back; opening a ranking asks at most 16 calls at 40 entries, another ranking's change refreshes the sidebar only. Closed #191, #145; open: #136 P2.2, #138, the S644 leftovers issue.

### S650: ranking works when installed from a publisher, and tells others its comparer's voice (for dogfood-triage / T13)
Main line, ahead of the rest: no published version of triage, rating, ranking or deliberation can write to Attitudes, so no published install can hold a board. A mod from a folder runs as `local/<slug>`, one from a publisher as `<publisher key>/<slug>`, and the mods write `local/<slug>` as a constant; attitudes refuses a kind its caller does not own (`kind_not_owned`). Sketched 2026-12-30 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs. No spec-check of its own. Why this way, with the traps found: https://github.com/civic-tech-pioneer/ranking/blob/main/factory/decisions/D003-own-identity.md

Outcomes:
1. Every kind, voice, role and source ranking owns carries its installed name: rankings, entries, pairs, preferences, pins, tiers, priors, the worklist, what it declares to attitudes, its saved index and declaration marker.
2. Under a publisher's name a person opens a ranking and compares; the comparer takes a turn and the next pair is a new one; another mod states a prior and a preference and takes them back; the order is right after each step (served).
3. One added read gives the voice ranking uses for a role and profile that the ranking's frame enables, and refuses any other. A mod that names the comparer as `taker` in `next-pairs` uses it and never builds the voice itself (triage does, next slice).
4. The page shows, filters and labels voices and kinds the same under both names, from ranking's own logic. The recorded demo (`run-demo`, the cassette) runs under both names.
5. As `local/ranking` nothing changes: a home made by the version before this slice opens, reads and orders as before.

- Rulings: the own name comes only from the host's `caller.self-identity`, read through one helper; when it fails the call refuses, it never falls back to `local/`. Who called (`caller.identity`) stays a separate question. Names under `local/<slug>` stay byte for byte as they are, so a home that runs the mod from a folder keeps reading its data. No stored record, id or approval is rewritten. Moving data from a `local/` install to a published one is not part of this.
- Served check: attitudes S648 builds a small runner that installs built mods as signed releases under a throwaway key, headless on Linux. When it is on attitudes' `main` or passes on `slice/S648`, use it for the outcome marked (served); otherwise land the unit tests, say so in the PR, and do not build a second runner.
- Known places: `logic/src/lib.rs` 189 to 199, 221, 254, 767, 2771, 3726; `ui-src/src/App.tsx` 77, 183, 669, 672; `ui-src/public/demo-cassette.json`. Look for more. A check in the gate fails on a new `local/ranking` outside tests and recordings.
- Touches: `logic/src/`, `wit/` (added reads only), `ui-src/`, `ui/`, `tests/`, `design/TECHNICAL.md` (interface; the known limit in section 9 goes), `design/FUNCTIONAL.md` only if F-API-1 needs a line, `design/LOG.md`.
- Leaves out: other mods, S647's set call (parked until this merges), publishing, a version bump.
- Done 2026-12-30 (PR #198, rebase 11b8618a; builder Codex, reviewer Claude; 2 rounds: r1 1/6, r2 0/4; about 4.5 hours in flight).
Digest: ranking works when installed from a publisher, and tells other mods which voice its comparer has. A home made as `local/ranking` opens as before.

### S647: a mod replaces its whole set of priors and comparisons in a ranking, and one order event follows (for dogfood-triage / T12b)
Main line: the second of two provider parts that triage's T12b (story DT9, S640, on hold) needs; the first is attitudes S646, `replace-agent-set` (merged, attitudes#243). Sketched 2026-12-30 by Deputy Scissors. Builder Codex, reviewer Claude. The adversary runs: a new write call and a new read (design/TECHNICAL.md 10). No spec-check of its own.
Why: triage states up to 140 priors and preferences one at a time, and each sends an `order-changed` from the call and more from the echo of attitudes' event. The host stops at 256 deliveries per top-level call, so open pages and other mods miss changes. Measured in https://github.com/civic-tech-pioneer/triage/pull/220 (the investigation of 2026-12-28); why this route: triage `factory/decisions/D001-unlock-statements.md`.

Outcomes:
1. In one call a mod gives its complete set of priors and preferences for one ranking, in its own agent voice. Ranking states what is new or different, retracts what is no longer in the set and leaves the rest: all of it or nothing. The reply says how many were stated, retracted and left alone (F-PRF-1 to 3, F-PRF-6, F-API-1; one new requirement).
2. One `order-changed` follows a set that changed something, the echo of attitudes' event included; a set equal to what is there writes nothing and sends nothing. A change that someone else makes at the same moment still gets its event.
3. The rules are those of `prior-as` and `prefer-as` for every entry: the same grants, consent, limits, source naming and refusals, and the same pair whichever way round it is given. A prior is refused when the ranking does not take stated priors; a set without priors is then fine. Nothing outside the set's bound changes: not a statement of the person, another mod, a role or the ranking page, no tier, no pin, no draft.
4. A mod can read back its own current set in a ranking in one call, with each prior's value, label and source, so it needs no copy of its own to know what was accepted. It gets only its own agent voice.
5. The order after a set equals the order after the same statements made one at a time.

- Rulings: the voice is always the calling mod's agent voice, taken from the host, never an argument; `self` and the page are refused by name. Ranking passes the caller to attitudes as the named mod, as `prior-as` does. Kinds: priors and preferences only. No freshness token: the calling mod runs one pass at a time (triage D001).
- Touches: `wit/` (added calls and records only), `logic/src/lib.rs`, `tests/`, `design/FUNCTIONAL.md` (by the `spec-change` skill), `design/LOG.md`, `design/TECHNICAL.md` (the interface section and 10). No page change.
- Constraints: additive; old consumers run unchanged. Use attitudes' `replace-agent-set` with `within` = the ranking, no loop over single calls. New pairs need a subject first: refuse what can be refused before making one, and say what a failed set can leave behind. Suppressing the echo must rest on what was observed, as `open-ranking` does it, so that it can never hide another change; if that cannot be shown, keep the second event and say so in the PR. Limits of attitudes' call (1024 entries) hold and are refused by name.
- Proof on the real host with attitudes main: a board of 40 entries with 40 priors and 100 preferences; a first set, an identical one, one with a single difference, and 40 sets that differ in one or two entries, one after the other. Record time, state reads, events sent and total deliveries per top-level call, downstream mods included, next to the same changes made with single calls. No event may be dropped at the host's limit.
- Leaves out: triage, tiers, pins, `self`, any change in attitudes.
- Done 2026-12-30 (PR #196, squash 95237694; builder Codex, reviewer Claude; 2 rounds: r1 2/7, r2 0/3; parked about 4 hours for S650).
Digest: a mod can replace and read back its whole set of scores and comparisons in a ranking; 140 statements take 0.7 s and one event instead of 10 s and 280.
