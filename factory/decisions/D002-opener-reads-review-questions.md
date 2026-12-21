---
id: D002
date: 2026-12-21
rung: 3
trigger: cross-axis
door: [C, H]
docs: [design/VISION.md#V7, design/FUNCTIONAL.md#F-API-1, design/TECHNICAL.md#6, design/TECHNICAL.md#10, AGENTS.md#open-questions]
blind_agree: true
rounds: 1
codex: local
outcome: escalated
human: answered-neither
---
# D002: may the mod that opened a ranking read that ranking's review questions for the person?

## Frame
triage S618 (dogfood-triage T3) BLOCKED (triage#186): triage, a mod that opened the board's ranking, calls `next-pairs(ranking, people-first, taker="self", count)` to merge ranking's review questions (F-PF-4) into the board's worklist (triage F-AGT-3). Since S617 (8ccdd353, #158) `authorize_self_read` refuses every mod caller with `self_read_unavailable`. Clauses quoted verbatim in the prompt below. Door: C (interface between projects; a security boundary) and H by this repository's AGENTS.md ("Those that go against a vision or weaken a security check are the human's"). Fit: V7 "The page does nothing the interface cannot" and F-API-1 ("read ... worklist") for; TECHNICAL 6 and 10.1 (S617) against: cross-axis. Kind: judgement.

## Prompt to Codex (blind)
# Question

Triage is a mod. It opens one ranking per board through ranking's C3 interface (`open-ranking`), and governs it. Triage's board must show the person's review questions from ranking: the rows ranking puts in the person's (`self`) worklist when agents' high-confidence order contradicts the person's relation or pin. Ranking's `next-pairs(ranking, lens, taker="self", count)` returns `self_read_unavailable` to every mod caller, since ranking S617 (merged today, closing issue #158, "logic next-pairs/inspect trust taker/target "self" from the request ... any api caller could read the person's review questions and their statement"). The build of triage's slice stopped there (BLOCKED). What should happen?

Answer with your blind position: list the options you see (at least two, and one that changes no document if one exists), your choice, and for each option the arguments for and against, each tied to a clause below or to evidence in this repository (you are in the ranking repository, read-only; the code is logic/src/lib.rs, `authorize_self_read` and its callers). Also answer: is the question framed fairly? About 800 words.

# Clauses (verbatim)

ranking design/VISION.md: "**V7 Interface first.** A person, another mod or an agent can do everything through one interface: open a ranking, create or add entries, compare, state priors, read the order and the preferences behind it. The page does nothing the interface cannot."
ranking design/VISION.md: "**V6 Ask the useful question.** The worklist offers the pair whose answer would change the top-k most, not a random one."

ranking design/FUNCTIONAL.md: "**F-API-1** Another mod or an agent does through the interface everything the page does: list, open, govern and archive rankings; create, add and remove entries; compare, tier, state priors and retract; read the order, top-k, own scores, worklist and the attitudes behind any entry or pair. It is told when the order changes."
ranking design/FUNCTIONAL.md: "**F-PF-4** When an agent's high-confidence order contradicts a person's current relation or pin, the person's worklist offers that statement for review without suspending its effect. On the page, the person sees the question and a link to retract the statement on Attitudes; it clears when the statement stops counting. A review question is separate from the blind comparison card."
ranking design/FUNCTIONAL.md: "**F-WRK-3** A taker sees a pair only: no strength, score, place or other author's preference."

ranking design/TECHNICAL.md section 6: "The page governs every ranking; a mod or agent governs the rankings it opened: `set-frame`, `archive`, `choose-prior`, and `add`, `create-entry` and `remove` on a closed frame. Any other caller gets `creator_page_only`; ... Ranking keeps the opener's identity in its index; the creator stays the participant (`self`, section 2)"
ranking design/TECHNICAL.md section 6: "A mod requesting `next-pairs` with taker `self` or `inspect` with target `self` gets `self_read_unavailable`; the page and the person's agent toolset can use those two personal views."
ranking design/TECHNICAL.md section 10 item 1: "`next-pairs` with `taker: "self"` and `inspect` with `target: "self"` check the host's `caller::who()` before any C1 read. This protects the person's self review queue and self inspection listing for the page and the person's agent toolset. A mod caller receives `self_read_unavailable` on those two requests; it can still request its own worklist and the attitudes behind an entry or pair under F-API-1. ... Known limit (S617 R1.1): a C3 caller can still read the person's `self` rows through `inspect` of a ranking, entry or pair, `own(ranking, "self", lens)`, `standings` and `pending-drafts`, as F-API-1 allows. The two guarded request values do not hide those rows from these other calls."

triage design/FUNCTIONAL.md: "**F-AGT-3** One worklist merges the capabilities' worklists for the board, most valuable first: a split rating, a close pair, a crux."

# Drivers
- V7/F-API-1: a mod does through the interface what the page does, worklist reads included.
- TECHNICAL 10.1 (#158): an arbitrary api caller should not read the person's review queue by naming `self`.
- triage F-AGT-3: the board's worklist merges the capabilities' worklists.
- Security: whatever is chosen must not let a mod reach a person's data it could not reach before, and must be easy to undo.

## Claude blind position (written 2026-12-21 ~11:30 UTC, before reading Codex)

Options:
- O1 Opener-scoped self read (ranking code + TECHNICAL 6/10.1 lines): `next-pairs`/`inspect` with `self` are allowed to the page, the person's agent toolset, and the mod that opened that ranking (the identity ranking already keeps in its index for governance). Every other mod still gets `self_read_unavailable`.
  + V7 "The page does nothing the interface cannot" and F-API-1 "read ... worklist" hold again for the mod that runs the board [claude, V7, F-API-1, diagnostic: yes]
  + Same scope rule as governance ("a mod or agent governs the rankings it opened", TECHNICAL 6), so no new kind of authority [claude, TECHNICAL 6, diagnostic: yes]
  + #158's attacker (an arbitrary api caller) stays refused [claude, TECHNICAL 10.1, diagnostic: yes]
  + Security test: (1) no new live data: the opener already reads the person's self rows via inspect/own/standings/pending-drafts (S617 R1.1 known limit); (2) a non-opener mod still refused; (3) undo = revert, nothing stored [claude, TECHNICAL 10.1 known limit]
  - Widens a check merged hours ago; the opener could be a buggy/compromised mod that learns which of the person's statements agents dispute [claude, accepted cost: it can already read those statements]
  - Needs a ranking slice before triage outcome 4 completes (delay vs Wed 23) [claude]
- O2 Change no document: triage's board links to ranking's page for review questions; triage merges only the questions it can read.
  + No security change [claude]
  - Breaks triage F-AGT-3 ("One worklist merges the capabilities' worklists") and V7 for ranking's opener [claude, diagnostic: yes]
- O3 Triage computes disagreement itself from self rows it can read (own/inspect) and agents' order.
  + No ranking change
  - Duplicates ranking's F-PF-4 logic in a consumer; diverges from ranking's own question set [claude, V7 one interface, diagnostic: yes]
- O4 Revert S617's guard.
  - Reopens #158 for every caller [claude, TECHNICAL 10.1, diagnostic: yes]

Choice: O1.

## Codex blind position (verbatim)
My choice is a narrow, ranking-owned read of review questions for the authenticated opener of that ranking, bounded by data already available through permitted reads. That requires an explicit contract decision, not an interpretation that governance already grants personal-read authority. The slice was right to stop.

One evidence qualification: the working checkout predates S617. I inspected the local `origin/main` ref at `8ccdd35`, which contains it; I changed nothing.

The code establishes a precise boundary. [`authorize_self_read`](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L1788) receives only the requested target and host caller class. It allows `self` for the page and a nonempty `agent:` caller, and rejects mods. Both `next_pairs` and `inspect` invoke it before lens validation or C1 reads. It neither receives the ranking nor checks its opener. Therefore triage’s governance is irrelevant to the present refusal.

I see four options.

1. **Keep the guard; reconstruct reviews in triage using permitted reads. No document change.**

   **For:** TECHNICAL 10.1 expressly permits reading self rows through ranking, entry and pair inspection, alongside `own`, `standings` and `pending-drafts`. [`review_questions`](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L1541) derives questions from current relations, pins, agent preferences, priors and the lens. Reconstruction from already accessible inputs is a plausible route that adds no read authority. It supports triage F-AGT-3 and is readily removable.

   **Against:** triage would duplicate ranking’s confidence rules, filtering and question lifecycle. A simple disagreement test would not reproduce ranking’s Wilson-bound and fitted-band conditions. That threatens F-PF-4’s meaning and V6’s useful-question promise. Moreover, returning an independently computed question is not literally merging ranking’s worklist. If the security requirement protects the *derived queue itself*, reconstruction also defeats its intent. This option needs a completeness and equivalence demonstration; the known-limit paragraph alone does not establish one.

2. **Give the authenticated opener narrowly scoped access to ranking’s review projection. This is my choice.**

   **For:** ranking remains responsible for deciding when a statement warrants review and when that question clears, preserving F-PF-4. Triage can merge the actual capability’s questions under F-AGT-3. It better satisfies F-API-1’s explicit inclusion of worklist reads and V7’s interface-first architecture. Existing opener identity and governance checks provide a reusable identity mechanism.

   The projection should use the existing review calculation, return only the required question fields, and apply only to the ranking that caller opened. Keep `inspect(target="self")` guarded; statement details can continue through the already permitted entry or pair inspection. No grant to other rankings, no triage-name exception, and no new C1 authority.

   **Against:** TECHNICAL sections 6 and 10.1 explicitly reject every mod’s self request. An opener exception therefore changes the security policy, even if it exposes no previously inaccessible underlying statements. Governance currently authorizes enumerated management operations; it is not consent to personal views.

   Acceptance must demonstrate that the projection depends exclusively on information that the same caller could already obtain, including under partial grants. Test opener versus non-opener, cross-ranking refusal, unavailable inputs and retraction. Make removal restore the blanket refusal. If the queue is independently protected information, this option fails the security driver and needs a different authorization decision.

3. **Add explicit, revocable personal delegation.**

   **For:** this directly addresses the distinction between governing a ranking and acting for its participant. A person could authorize triage for one ranking’s review view, with a narrow scope and revocation. It preserves F-PF-4 and F-AGT-3 while resisting arbitrary callers naming `self`.

   **Against:** it introduces consent state, lifecycle handling and additional contracts. Nothing inspected establishes an existing delegation mechanism. More fundamentally, a new grant allows access previously refused: reversibility does not by itself satisfy “no data it could not reach before.” Under that strict driver, delegation is not automatically admissible.

4. **Preserve the refusal and defer the personal-review part of triage. No document change if it remains explicitly unfinished.**

   **For:** it exactly respects TECHNICAL 6/10.1 and the tested S617 boundary. Other board work can proceed independently.

   **Against:** it does not fulfill the stated board requirement. Treating a mod’s own worklist as the person’s would be incorrect: [`next_pairs`](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L2818) adds review rows only for `self` under people-first. Declaring a reduced board complete would require reconciling its functional promise.

The question is substantially fair: it supplies both the capability promise and the security restriction, including the inconvenient known limit. But it embeds two disputed premises. Opening and governing a ranking does not currently authorize personal reads. Conversely, blocking two selector values does not establish confidentiality of the underlying statements.

“Before” also needs a reference point, and “data” must distinguish underlying statements from the derived queue. My choice uses today’s permitted information boundary. Under AGENTS.md’s chain, the lower technical restriction needs reconciliation with F-API-1; because relaxing a security check is explicitly the human’s decision, that reconciliation should be deliberate, not smuggled through a workaround.
## Round 1 prompt: same clauses, the merged tree below, cross-examination task

## Codex round 1 (verbatim)
I retain **O1**, with a sharper distinction between granting access to a computed projection and disclosing previously unavailable information. Evidence below uses cached `origin/main` at `8ccdd35`, which contains S617; the working tree predates it.

**1. Strongest case for an option I did not choose: O3.**

O3 makes authority explicit. Opening a ranking establishes responsibility for its configuration; it does not necessarily mean the person authorized that opener to receive a personalized account of which statements they should reconsider. Those are different relationships, even when both concern the same ranking.

A review question carries meaning beyond two subject identifiers: ranking has identified a current personal statement that conflicts with sufficiently confident agent evidence. Explicit, revocable delegation would let the person decide whether a board should present that interpretation. It would also survive future changes better: if ordinary inspection becomes more restrictive, review access would still rest on an intentional permission rather than today’s broad readability.

The strongest argument for O3 is therefore coherent authorization, rather than secrecy alone. Its additional state and lifecycle are the cost of representing a distinction that may matter to the person.

**2. Strongest objection to my own choice.**

O1 turns opener identity into a new entitlement immediately after S617 deliberately excluded mod callers from personal review requests. Calling it “the same scope as governance” establishes an implementable boundary; it does not establish consent. The existing `may_govern` function checks page status or equality with the stored opener identity. It contains no personal-review authorization decision ([code, lines 1848–1872](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L1848)).

Nor does existing reconstructibility make the policy change disappear. A dedicated projection makes personal inference easier, reliable, and supported. O1 expressly changes who may receive ranking’s answer. Presenting that as merely repairing an interface would understate the decision.

There is also an implementation trap: exempting the opener from `authorize_self_read` wholesale would expose the ordinary personal worklist alongside review questions. O1’s justification supports only the stated review projection. It must preserve the separate `inspect("self")` guard and refuse unrelated callers and rankings.

**3. My choice again: O1, unchanged.**

The decisive argument is ownership of the calculation. F-PF-4’s review semantics belong to ranking. O2 would require triage to reproduce the confidence thresholds, lens handling, pin treatment, and fitted-band behavior, then remain synchronized as ranking evolves. That conflicts directly with triage’s “combines, never re-implements” goal and makes its merged worklist less trustworthy.

O1 allows the board’s opener to compose ranking’s actual result while keeping the personal statement in force and leaving confirmation and retraction with the person. O3 becomes preferable if an independently revocable review permission is a product requirement. The present contracts and acknowledged readable inputs do not, by themselves, justify introducing that lifecycle.

This remains an explicit security-policy amendment for human decision under AGENTS.md, followed by a ranking slice—not permission to weaken the guard incidentally while implementing triage.

**Does O1 expose anything the caller could not already read or compute? No, in informational content.**

The code supports that answer:

- `inspect` guards the literal target `"self"`, but accepts a ranking, entry, or pair target. Ranking-target inspection includes its pair and entry subjects; `inspected` does not apply the author restriction to those ordinary targets. Returned fields include author, voice, value, basis, state, source, and sequence ([inspection](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L2863), [filter](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L1924)).
- `review_questions` derives its result from current preferences, priors, entries, pins, and the lens. It applies the Wilson threshold or fitted-band separation, then returns pairs marked `relation` or `pin`; it consults no additional private source ([calculation](https://github.com/civic-tech-pioneer/ranking/blob/8ccdd35/logic/src/lib.rs#L1540)).

Thus **new permission to obtain ranking’s computed result: yes; previously unavailable personal information: no**. TECHNICAL 10.1 explicitly records that distinction’s factual basis.
## Claude round 1
Strongest case for O3 (not chosen): opening a ranking is responsibility for its configuration, not the person's consent to a personal view; an explicit revocable delegation records that consent and survives a later narrowing of `inspect`. Strongest objection to O1: it turns the opener's identity into a personal-read entitlement hours after S617 refused all mods; "already readable" lowers the information risk but is not consent. Choice: O1, unchanged (ranking owns F-PF-4's calculation; O2 makes triage re-implement it, against triage's "combines, never re-implements"; O3's consent lifecycle is not asked for by any contract today and is collective-stack D-AUTH's job).

## Tree
Q  May the opener mod read that ranking's `self` review questions?
O1 Opener-scoped review projection: ranking returns only the review-question fields of `next-pairs(self)` to the mod that opened that ranking (the identity `may_govern` already checks); the ordinary self comparison worklist and `inspect(target="self")` stay refused; every other mod and ranking refused. changes: ranking logic, TECHNICAL 6 and 10.1. door: C+H (weakens S617's check). undo: revert one branch in `authorize_self_read`; nothing stored.
   + V7, F-API-1 hold for the board's mod; ranking keeps F-PF-4's meaning [claude, codex; diagnostic: yes]
   + no information the opener could not already read: 10.1 known limit; `review_questions` (logic/src/lib.rs ~1540) derives only from current rows the caller can inspect [codex r1 with code refs, claude; diagnostic: yes]
   - governance is not consent to personal views [codex] status: accepted cost for both, pending the human
   - needs a ranking slice before triage shows the questions [claude] status: accepted cost (S618 builds the rest meanwhile)
O2 Triage reconstructs questions from permitted reads. - duplicates Wilson/fitted-band logic, triage "never re-implements" [claude, codex; diagnostic: yes]
O3 Explicit revocable delegation per ranking. + coherent authorization [codex]; - new consent lifecycle no contract asks for; still new access [codex, claude]
O4 Keep the refusal; board links to ranking's page. - breaks triage F-AGT-3, V7 [claude, codex; diagnostic: yes]
O5 Revert S617. - reopens #158 for all callers [claude; diagnostic: yes]
Positions: blind: claude O1, codex O1; r1: claude O1, codex O1 (unchanged).

## Section 4
1 same option: yes. 2 changes named: none changed. 3 diagnostic cons rebutted or accepted: yes (consent con accepted by both as the human's call). 4 keeps every VISION clause, no Door H: NO, AGENTS.md makes weakening a security check the human's. 5 deciding fact backed by code: yes (codex cited review_questions and inspect; TECHNICAL 10.1 known limit). 6 each option steelmanned by a non-chooser: yes (codex blind gave the case for O2-O4, claude r1 for O3, codex r1 for O3).
Outcome: escalated to the human (rung 3) only on condition 4. Recommended: O1. Meanwhile S619 builds O1 on its branch; it merges only on the human's yes.

## Human's answer
2026-12-21 ~18:20 UTC: "I don't need an agent to ask questions. We established the rules for relative prioritization. This seems unnecessary". The premise (triage shows ranking's review questions) is dropped, so neither option is built; S619 (#168) closed unmerged.
