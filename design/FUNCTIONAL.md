# Ranking: functional

What ranking does, without technology. `VISION.md` says why, `TECHNICAL.md`
how. The terms of `../attitudes/design/FUNCTIONAL.md` section 1 hold here.

## 1. Terms

| Term | Meaning |
|---|---|
| ranking | One ordering question in a space, such as "which matters more now". A subject; its creator is who opened it. |
| entry | A subject the ranking orders, often made by another capability. |
| criterion | What "more" means: a sentence, or a subject such as a `rating.dimension`. |
| preference | One author's judgement on a pair of entries: a over b, b over a, or equal. |
| tier | One author's rough placement of an entry: S, A, B, C, D, E or F. |
| prior | An absolute signal the creator chose: the authors' tiers, or a `../rating` scale's score or one of its dimensions. |
| strength | An entry's Bradley–Terry strength, from preferences. |
| fused score | Prior and strength blended into one number in [0, 1], with its tier label. |
| order | The entries by fused score, under a lens. |
| split | Authors' own fits disagree on an entry: at least two, spread wide. |
| top-k | The first k entries of the order, each marked sure or likely. |

## 2. Requirements

### 2.1 Rankings

- **F-RNK-1** An author opens a ranking in a space with a title and a criterion, and becomes its creator.
- **F-RNK-2** The creator sets who may add entries: every author in the space, or only the creator.
- **F-RNK-3** An entry can be any subject in the space (`../attitudes` F-SUB-2). The same subject is the same entry each time it is added.
- **F-RNK-4** The creator chooses the prior: none, tiers, or a scale of `../rating` (its score, or one dimension), and can change it.

### 2.2 Preferences and tiers

- **F-PRF-1** An author compares two entries: one over the other, or equal.
- **F-PRF-2** Judging the same pair again replaces the earlier judgement, whichever way round the pair was shown.
- **F-PRF-3** An author can retract a preference; the order forgets it.
- **F-PRF-4** When the prior is tiers, an author can place an entry in a tier. Placing it again replaces the earlier tier.
- **F-PRF-5** The order is the same whatever order the preferences arrived in.

### 2.3 The order

- **F-ORD-1** Every entry with a preference or a prior has a place. Ties go to the entry in more comparisons, then by id.
- **F-ORD-2** Each entry shows its fused score, tier label, strength, prior, number of comparisons, and each author's own place for it.
- **F-ORD-3** An entry is marked split when the authors who compared it disagree widely on it.
- **F-ORD-4** An author sees what their own comparisons alone say: their order, and each entry on 1 to 9.
- **F-ORD-5** A reader asks for the top k under a lens, and each of the k is marked sure (no entry outside the k could plausibly pass it) or likely.

### 2.4 People and agents

- **F-AGT-1** The comparer role compares in its own agent voice. Each ask shows it the criterion and the two entries, nothing else.
- **F-AGT-2** A person's coding agent compares in its own voice, or drafts for the person, who confirms (`../attitudes` F-AGT-2).
- **F-AGT-3** A comparer may decline a pair. Nothing is written.

### 2.5 Worklist and interface

- **F-WRK-1** The worklist first offers each taker the entries they compared least, until each is in two of their comparisons.
- **F-WRK-2** Then it offers the pairs whose answer would most change the top-k, those the order is least sure of first.
- **F-WRK-3** A taker sees a pair only: no strength, score, place or other author's preference.
- **F-API-1** Another mod opens a ranking over given subjects, adds and removes entries, and reads the order and top-k. It is told when the order changes.

### 2.6 Showcase page

It meets the shared rules F-SHW-1 to F-SHW-8 (`../attitudes/design/FUNCTIONAL.md` 2.7). The demo: "rank fifteen films", with a comparer profile and a tier prior.

- **F-SHW-K1** The ladder: the order with each entry's strength and its certainty as a band; places swap with a visible motion when a preference changes them.
- **F-SHW-K2** This or that: two entries side by side, chosen by the worklist; left, right or equal by one key, the next pair at once.
- **F-SHW-K3** Per author: each author's own order in a column beside the group's, with lines between the same entries, so disagreement is a picture.
- **F-SHW-K4** The top-k line: where the order stops being sure, drawn on the ladder.
- **F-SHW-K5** The tier board (S to F) when the prior is tiers; dragging an entry to a tier states a tier.

## 3. Journeys

**Triage hands over.** Dana's triage app has a rating scale "What next"
over twenty items. It opens a ranking "Which first" over the same items,
criterion "matters more this quarter", prior the scale's score.

**Fay compares.** Fay finds sliders hard. The worklist gives her pairs;
after twenty-five she has seen each item twice. Her own order shows on her
page, and item 12 reads 7.4 on her 1 to 9.

**Agents narrow the top.** Dana asks for the top five: three sure, two
likely. She lets two comparer agents run. Each takes the pairs straddling
fifth place. After forty answers the top five reads five sure.

**A split.** Item 4 is first in Fay's own fit and fifteenth in Eli's. It is
marked split; Dana puts it on Thursday's agenda, or opens a deliberation
on it (`../attitudes` A2).

## 4. Open questions

See `TECHNICAL.md` section 8.
