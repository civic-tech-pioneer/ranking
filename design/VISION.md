# Ranking: vision

For a group, and its people's agents, that needs to know what comes first, ranking is the capability
that folds every author's preferences between two subjects, and rough tiers, into one order with a
confidence, and says which next comparison would settle the most; unlike a score per subject, it
never asks anyone for a number they had to invent.

## Why

Most groups do not need a number per subject; they need to know what comes first. And most authors
find "is A more urgent than B?" easier and more honest than "how urgent is A, from 1 to 9?". Ranking
asks for that: a preference between two subjects, or a rough tier. It folds every author's
preferences into one order with a confidence, and says which next comparison would settle the most.

Ranking is a capability on the attitudes layer, and its interface comes first: everything ranking
does, another mod or an agent can ask for. Its own page uses that interface to manage and use
rankings: list them, see every entry and preference inside, govern each one, compare, read its top,
and start a demo. People and agent voices compare side by side, as opinions or, for a judge, as
assessments; which of them count is the reader's lens, never a mode.

Ranking stands alone. It reads no other capability. A signal from outside, such as an app's own
estimate of each entry, enters only as a prior that the creator, or a mod or agent with the
creator's consent, states on the ranking; its provenance names the source, and ranking never knows
more of it. Apps that combine ranking with other capabilities live above it.

ComputeNet built rankings twice before: pairwise preferences with many engines and a bias-safe
worklist for agents, and absolute tiers fused with pairwise preferences. One engine of those is kept
here.

## Goals

- **V1 Relative is easier than absolute.** An author says a over b, or equal; optionally a tier.
  Never a number they had to invent.
- **V2 Order-free.** The order depends on the current preferences, not on the order they arrived
  in, so two homes agree.
- **V3 Each author's view, and the group's.** A fit per author shows what they said; the group's
  order folds them under a lens. Where authors disagree on an entry, it is marked split.
- **V4 A prior is a head start.** The creator may start the order from the authors' tiers or from
  stated priors; preferences refine it. Ranking does not care where a stated prior came from, only
  who stated it.
- **V5 Top-k with confidence.** A reader asks for the top k and learns which of them are sure and
  which only likely.
- **V6 Ask the useful question.** The worklist offers the pair whose answer would change the top-k
  most, not a random one.
- **V7 Interface first.** A person, another mod or an agent can do everything through one
  interface: open a ranking, create or add entries, compare, state priors, read the order and the
  preferences behind it. The page does nothing the interface cannot.
- **V8 Opinions and assessments.** An agent compares as a participant would, an opinion, or as a
  judge of the stated criterion, an assessment. A reader's lens counts either or both.

## Non-goals

- **VB1 No binding votes.** An order informs; nothing in ranking executes it.
- **VB2 Not every ranking engine.** One deterministic engine; ComputeNet's other engines stay there.
- **VB3 No absolute scores per dimension.** A ranking orders entries on one criterion; its only
  absolute signal is the prior its creator chose.
- **VB4 No reading other capabilities.** An outside signal is a stated prior, never a read.
- **VB5 No anonymity.** Every preference has an author on it.

## Trade-offs

- V2 beats V6 when a faster or more adaptive engine would make the order depend on arrival.

## Priorities

Ranked: one person and their agents first.

1. A person opens and governs rankings, compares pairs, and sees the group's order, their own order
   and where authors split, with every preference behind it (V1, V2, V3, V7).
2. Comparer agents and judges compare beside the person, a reader counts opinions, assessments or
   both, and the person is offered first the pairs that cover every entry, then those that settle the
   top (V6, V8).
3. A ranking starts from tiers or stated priors, and a reader sees the top k with which are sure
   (V4, V5).
4. A person's coding agent, or a judge service, ranks through the same interface with consent (V7,
   V8).

## Success

- A person compares pairs by keyboard, and after a few rounds sees an order with its top k marked sure
  or likely.
- Two people who hold the same preferences see the same order, whatever order the preferences
  arrived in.
- Each author's own order shows beside the group's, and an entry they disagree on is marked split.
- A person who opens what a comparer agent was asked finds only the criterion and the two entries.

## Later

- A person's coding agent, or an outside judge, compares in its own voice, once its delegation from
  the person can be checked (V8).
