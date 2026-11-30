# Ranking: vision

Why this capability exists and what comes first. With `FUNCTIONAL.md` (what)
and `TECHNICAL.md` (how) it is this mod's spec chain, in that order of
truth. Status: incubating (`../projects.toml`). Paths such as `spec/…` are
watane's. It stands on `../attitudes`, whose terms (subject, attitude,
kind, author, agent voice, draft, space, aggregate, lens, worklist, role)
mean what `../attitudes/design/FUNCTIONAL.md` says. With `../rating` it
replaces the earlier `alignment` draft.

## Why

Most groups do not need a number per subject; they need to know what comes
first. And most authors find "is A more urgent than B?" easier and more
honest than "how urgent is A, from 1 to 9?". Ranking asks for that: a
preference between two subjects, or a rough tier. It folds every author's
preferences into one order with a confidence, and says which next
comparison would settle the most.

Ranking is an L3 capability (`../attitudes/design/VISION.md`, the layers):
not an app. It is a backend other mods call (triage first), plus one
showcase page to open a ranking, compare, and read its top. People and
agent voices compare side by side; which of them count is the reader's
lens, never a mode.

ComputeNet built rankings twice (`../computenet`): `demo/backlog-triage`
(pairwise preferences, eight engines, a bias-safe worklist for agents) and
`demo/tiering` (absolute tiers fused with pairwise preferences, S to F).
`demo/alignment`'s `PairwiseFit` is the engine kept here.

## Goals

- **A1 Relative is easier than absolute.** An author says a over b, or
  equal; optionally a tier. Never a number they had to invent.
- **A2 Order-free.** The order depends on the current preferences, not on
  the order they arrived in, so two homes agree (`../attitudes` A4).
- **A3 Each author's view, and the group's.** A fit per author shows what
  they said; the group's order folds them under a lens. Where authors
  disagree on a subject, it is marked split.
- **A4 Scores are a head start.** When `../rating` has scored the same
  subjects, its score is the ranking's prior; preferences refine it.
- **A5 Top-k with confidence.** A reader asks for the top k and learns
  which of them are sure and which only likely.
- **A6 Ask the useful question.** The worklist offers the pair whose
  answer would change the top-k most, not a random one.
- **A7 Other mods order, ranking fits.** A mod opens a ranking over its own
  subjects and reads the top back; it never declares ranking's kinds.

## How ranking and rating relate

They meet in one direction: ranking reads `rating.scores@1` (or one
dimension's mean) as its prior and fuses it with preferences, as
`demo/tiering` fused tiers with preferences. Rating never reads ranking.

The old bridge from comparisons to ratings lives here now, as the
aggregate `ranking.as-rating@1`: each author's fit mapped onto 1 to 9. It
is shown to the author and any capability may read it, but it never
becomes a rating attitude, so rating's numbers stay what authors stated
(`../rating/design/VISION.md`, how rating and ranking relate). An app that
holds both reads the ranking's fused order as its final order.

## Order of work

Stage 2 of `../attitudes/design/VISION.md`: one person and their agents.

1. **Preferences and the fit.** Rankings, entries, pairwise preferences,
   Bradley–Terry per author and pooled, the split marker, the showcase page.
2. **Comparer agents and the worklist.** The comparer role, coverage first,
   then the most informative pairs.
3. **Priors and tiers.** A scale's score as prior, tiers, fusion, top-k
   with confidence.
4. **Triage v0** calls rating and ranking together (stage 3).

## Non-goals

- **No binding votes.** An order informs; nothing in ranking executes it.
- **Not every ranking engine.** One deterministic engine; ComputeNet's
  elo, glicko, trueskill, wenglin, mean, wilson and meta stay there
  (`TECHNICAL.md` section 3 says why).
- **No absolute ratings.** Numbers per dimension live in `../rating`.
- **No anonymity.** Every preference has an author on it.
