# Ranking: vision

Why this capability exists and what comes first. With `FUNCTIONAL.md` (what)
and `TECHNICAL.md` (how) it is this mod's spec chain, in that order of
truth. Status: incubating (`../projects.toml`). Paths such as `spec/…` are
watane's. It stands on `../attitudes`, whose terms (subject, attitude,
kind, basis, author, agent voice, judge, draft, space, aggregate, lens,
worklist, role) mean what `../attitudes/design/FUNCTIONAL.md` says.

## Why

Most groups do not need a number per subject; they need to know what comes
first. And most authors find "is A more urgent than B?" easier and more
honest than "how urgent is A, from 1 to 9?". Ranking asks for that: a
preference between two subjects, or a rough tier. It folds every author's
preferences into one order with a confidence, and says which next
comparison would settle the most.

Ranking is an L3 capability (`../attitudes/design/VISION.md`, the layers),
and its interface comes first: everything ranking does, another mod or an
agent can ask for, as calls or as tools. Its own page uses that interface
to manage and use rankings: list them, see every entry and preference
inside, govern each one, compare, read its top, and start a demo. People
and agent voices compare side by side, as opinions or, for a judge, as
assessments; which of them count is the reader's lens, never a mode.

Ranking stands alone. It reads no other capability. A signal from outside,
such as an app's own estimate of each entry, enters only as a prior that
the creator, or a mod or agent with the creator's consent, states on the
ranking; its provenance names the source, and ranking never knows more of
it (attitudes `F-AGG-4`). Apps that combine ranking with other
capabilities live above it, at L4.

ComputeNet built rankings twice (`../computenet`): `demo/backlog-triage`
(pairwise preferences, eight engines, a bias-safe worklist for agents) and
`demo/tiering` (absolute tiers fused with pairwise preferences, S to F).
`demo/alignment`'s `PairwiseFit` is the engine kept here.

## Goals

- **V1 Relative is easier than absolute.** An author says a over b, or
  equal; optionally a tier. Never a number they had to invent.
- **V2 Order-free.** The order depends on the current preferences, not on
  the order they arrived in, so two homes agree (attitudes `V4`).
- **V3 Each author's view, and the group's.** A fit per author shows what
  they said; the group's order folds them under a lens. Where authors
  disagree on an entry, it is marked split.
- **V4 A prior is a head start.** The creator may start the order from the
  authors' tiers or from stated priors; preferences refine it. Ranking
  does not care where a stated prior came from, only who stated it.
- **V5 Top-k with confidence.** A reader asks for the top k and learns
  which of them are sure and which only likely.
- **V6 Ask the useful question.** The worklist offers the pair whose
  answer would change the top-k most, not a random one.
- **V7 Interface first.** A person, another mod or an agent can do
  everything through one interface: open a ranking, create or add entries,
  compare, state priors, read the order and the preferences behind it.
  The page does nothing the interface cannot.
- **V8 Opinions and assessments.** An agent compares as a participant
  would, an opinion, or as a judge of the stated criterion, an assessment.
  A reader's lens counts either or both.

## Order of work

Stage 2 of `../attitudes/design/VISION.md`: one person and their agents.
Each step is a vertical slice: interface, aggregate and page together, so
each is seen working.

1. **Preferences, the fit, the page.** Rankings, own and added entries,
   pairwise preferences, Bradley–Terry per author and pooled, the own
   score, the split marker; the page lists, opens and governs rankings,
   shows the ladder and this-or-that, and inspects every preference.
2. **Comparer agents, judges, the worklist.** The comparer role, judges
   enabled per ranking, the basis lens; coverage first, then the most
   informative pairs, taken in place on the page.
3. **Tiers, stated priors, fusion, top-k.** Both priors, the fused order,
   top-k with confidence; the tier board and the top-k line on the page.
4. **The toolset.** The interface as an MCP toolset, so a person's coding
   agent or a judge service outside the space's roles ranks with consent.

## Non-goals

- **VB1 No binding votes.** An order informs; nothing in ranking executes it.
- **VB2 Not every ranking engine.** One deterministic engine; ComputeNet's
  elo, glicko, trueskill, wenglin, mean, wilson and meta stay there
  (`TECHNICAL.md` section 3 says why).
- **VB3 No absolute scores per dimension.** A ranking orders entries on one
  criterion; its only absolute signal is the prior its creator chose.
- **VB4 No reading other capabilities.** An outside signal is a stated prior,
  never a read.
- **VB5 No anonymity.** Every preference has an author on it.
