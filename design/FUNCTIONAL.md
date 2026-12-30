# Ranking: functional

What ranking does, without technology. `VISION.md` says why, `TECHNICAL.md`
how. The terms of `../attitudes/design/FUNCTIONAL.md` section 1 hold here.

## 1. Terms

| Term | Meaning |
|---|---|
| ranking | One ordering question in a space, such as "which matters more now". A subject; its creator is who opened it. |
| entry | A subject the ranking orders: one created in the ranking, or any subject of the space added to it. |
| own entry | An entry created directly in a ranking, with a title and an optional body and link: ranking's own subject type. |
| criterion | What "more" means: a sentence, optionally about a subject. |
| preference | One author's judgement on a pair of entries: a over b, b over a, or equal. An opinion, or an assessment when a judge states it. |
| tier | One author's rough placement of an entry: S, A, B, C, D, E or F. |
| stated prior | An absolute value for an entry, in per-mille with a label, stated by the creator or with the creator's consent. Its provenance names where it came from. |
| prior | The absolute signal the creator chose: none, the authors' tiers, or the stated priors. |
| strength | An entry's Bradley–Terry strength, from preferences. |
| fused score | Prior and strength blended into one number in [0, 1], with its tier label. |
| order | The entries by fused score, under a lens. |
| own score | An entry's score in one author's own fit, on 1 to 9. |
| split | Authors' own scores disagree on an entry: at least two, spread wide. |
| top-k | The first k entries of the order, each marked sure or likely. |
| pin | A person's statement that an included entry stays above every unpinned entry. |

## 2. Requirements

### 2.1 Rankings and entries (serves V4, V7)

- **F-RNK-1** An author opens a ranking in a space with a title and a criterion, and becomes its creator.
- **F-RNK-2** The creator sets who may add entries: every author in the space, or only the creator.
- **F-RNK-3** An entry can be any subject in the space (attitudes `F-SUB-2`). The same subject is the same entry each time it is added.
- **F-RNK-4** The creator chooses the prior: none, tiers, or stated priors, and can change it.
- **F-RNK-5** An author who may add entries can create one directly in the ranking: a title, and optionally a body and a link.
- **F-RNK-6** An entry can be removed by whoever may add entries; its preferences then stop counting, and count again if it is added back.

### 2.2 Preferences, tiers and priors (serves V1, V2, V4)

- **F-PRF-1** An author compares two entries: one over the other, or equal.
- **F-PRF-2** Judging the same pair again replaces the earlier judgement, whichever way round the pair was shown.
- **F-PRF-3** An author can retract a preference, tier or stated prior; the order forgets it.
- **F-PRF-4** When the prior is tiers, an author can place an entry in a tier. Placing it again replaces the earlier tier.
- **F-PRF-5** The order is the same whatever order the preferences arrived in.
- **F-PRF-6** When the prior is stated priors, the creator states a prior per entry, in per-mille with a label. Another mod may state it too, with the creator's consent, as the creator's or as an agent's (F-AGT-7); it names its source, and ranking reads only the value. Under people first, the creator's own prior on an entry counts instead of an agent's.
- **F-PF-1** Under people first, each current preference a person states is one relation. The order keeps every feasible relation and pin. It uses the fewest pairwise moves from the agents' order within a fixed, deterministic step budget; after that budget, it returns a deterministic feasible order close to the agents' order. Order, top and standings stay within host time and linear memory limits for boards of at least 100 entries. Within the fixed step budget, the equal-move tie-break prefers a dragged winner above the crossed entry without sinking that entry below unrelated agents' neighbours when an equal-move order keeps it there.
- **F-PF-2** A person may pin or unpin an entry. Every current pin puts its entry above every unpinned entry, including entries added later. Preferences among pinned entries govern their order; a retracted relation or pin stops counting.

### 2.3 The order (serves V3, V5)

- **F-ORD-1** Every entry with a preference or a prior has a place. Ties go to the entry in more comparisons, then by id.
- **F-ORD-2** Each entry shows its fused score, tier label, strength, prior, number of comparisons, and each author's own place for it.
- **F-ORD-3** An entry is marked split when the authors who compared it disagree widely on it.
- **F-ORD-4** An author sees what their own comparisons alone say: their order, and each entry's own score on 1 to 9.
- **F-ORD-5** A reader asks for the top k under a lens, and each of the k is marked sure (no entry outside the k could plausibly pass it) or likely.
- **F-PF-3** People-first order is deterministic from current statements regardless of their arrival order. A pinned entry, and an entry whose place is fixed by the person's relations, reads sure in top-k and standings. Other lenses retain their order.

### 2.4 People and agents (serves V8)

- **F-AGT-1** The comparer role compares in its own agent voice, as an opinion. Each ask shows it the criterion and the two entries, nothing else.
  One awaited role turn uses a pair already taken from the worklist, or chooses
  one when none is supplied. It returns the stated attitude id or a typed
  refused, unavailable, failed, claim-held, session-limit, role-not-in-frame,
  or no-pair result. A held claim means another turn already holds this pair;
  session-limit means the participant has reached the live-session cap. The page
  runs one such turn per click and tells the participant which blocked it: this
  pair is already being compared, or too many agent turns are active, with a
  later retry for either. Dropping a pending imported role call releases its
  claim at once; closing a page's HTTP connection does not drop that call.
- **F-AGT-2** A person's coding agent drafts comparisons for the person, who confirms on Attitudes (attitudes `F-AGT-2`).
- **F-AGT-3** A comparer may decline a pair. Nothing is written.
- **F-AGT-4** The creator enables the judge role per ranking. A judge compares as an assessment of the criterion, with the same ask as a comparer. Only an enabled judge's assessments count.
- **F-AGT-5** The basis lens (opinions, assessments, both) applies to the fit, each author's own score, the fused order, the top-k and the split marker.
- **F-AGT-6** An agent outside the space's roles uses ranking's interface as tools with the participant's consent; comparisons and priors it proposes are drafts the participant confirms on Attitudes (attitudes `F-AGT-5`).
- **F-AGT-7** A preference, tier, prior or pin a person states on ranking's page counts at once as theirs. Another mod the participant approved states them through the interface as the person's or as an agent's, as it says; each counts at once and names that mod (attitudes `F-AGT-6`).
- **F-AGT-8** A mod can replace its complete agent set of preferences and stated priors in one ranking in one call: changed entries count at once, absent entries are retracted, and equal entries stay unchanged. The set is atomic and reports stated, retracted and unchanged counts. A changed set tells subscribers once; an equal set writes and tells nothing. The mod can read back only its own current agent set, including prior values, labels and sources. The same grants, consent, values and pair identity as individual direct statements apply; no person, other mod, tier, pin or draft is changed.

### 2.5 Worklist and interface (serves V6, V7)

- **F-WRK-1** The worklist first offers each taker the entries they compared least, until each is in two of their comparisons.
- **F-WRK-2** Then it offers the pairs whose answer would most change the top-k, those the order is least sure of first.
- **F-WRK-3** A taker sees a pair only: no strength, score, place or other author's preference.
- **F-PF-4** When an agent's high-confidence order contradicts a person's current relation or pin, the person's worklist offers that statement for review without suspending its effect. On the page, the person sees the question and a link to retract the statement on Attitudes; it clears when the statement stops counting. A review question is separate from the blind comparison card.
- **F-API-1** Another mod or an agent does through the interface everything the page does: list, open, govern and archive rankings; create, add and remove entries; compare, tier, state priors and retract; read the order, top-k, own scores, worklist and the attitudes behind any entry or pair. It is told when the order changes.

### 2.6 The ranking page (serves V7)

It meets the shared rules attitudes `F-APP-1` to `F-APP-5` and `F-SHW-1` to `F-SHW-8`. The demo: "rank fifteen films", with two comparer profiles, a judge of "the better-made film", and a tier prior.

- **F-APP-K1** The list: the participant's rankings per space, each with its criterion, entry count and top three; create, open, rename and archive from it.
- **F-APP-K2** The frame editor: title, criterion, who may add, the prior (none, tiers, stated priors), the roles and judges that run, the muted voices.
- **F-APP-K3** Entries: create an own entry (title, body, link), add a subject of the space, remove one; with stated priors, set each entry's prior and label, and see each prior's source.
- **F-APP-K4** Inspect: per pair, every preference on it with author, voice, basis, state, provenance and history; per author, all their preferences and their own order. Per entry, a current pin is listed with its author, voice, state and a link to retract it on Attitudes.
- **F-SHW-K1** The ladder: the order with each entry's strength and its certainty as a band; places swap with a visible motion when a preference changes them. The shared Voices switch offers People first; the ladder marks pinned entries and lets a person pin or unpin.
- **F-SHW-K2** This or that: two entries side by side, chosen by the worklist; left, right or equal by one key, the next pair at once.
- **F-SHW-K3** Per author: each author's own order in a column beside the group's, with lines between the same entries, so disagreement is a picture.
- **F-SHW-K4** The top-k line: where the order stops being sure, drawn on the ladder.
- **F-SHW-K5** The tier board (S to F) when the prior is tiers; dragging an entry to a tier states a tier.

## 3. Journeys

**Dana opens a ranking.** Dana opens "What to read next", criterion
"teaches me most for this quarter's work", prior tiers. She creates eight
entries directly, each a title and a link, and adds twelve notes already
in her space. Another mod adds two more through the interface.

**Dana compares.** Sliders are hard for her. The worklist gives her pairs;
after twenty-five she has seen each entry twice. Her own order shows on the
page, and entry 12 reads 7.4 on her 1 to 9. She drags five entries onto
the tier board, and the ladder shifts.

**Agents narrow the top.** Dana asks for the top five: three sure, two
likely. She lets two comparer agents run. Each takes the pairs straddling
fifth place. After forty answers the top five reads five sure. Under the
lens "people only" two are still likely.

**A judge, a prior and a split.** Dana opens "Which bug first", criterion
"loses more user data", prior stated priors. With her consent her coding
agent, through the toolset, drafts a prior per bug from the crash log;
she confirms them on Attitudes, and each names the log as its source. She enables a judge. Under the lens
"assessments" the judge's order shows alone; under "both" bug 4 is first
in the judge's fit and last in a comparer's, and is marked split. Dana
opens bug 4 and reads each preference behind it.

## 4. Later

- A person's coding agent, or an outside judge, compares in its own voice, once attitudes checks the
  delegation from the person (attitudes `F-AGT-6`).
