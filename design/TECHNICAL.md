# Ranking: technical

How ranking does what `FUNCTIONAL.md` says. Interface names are proposals
until the mod is adopted; section 8 holds the open questions. Store,
drafts, lenses and claims are `../attitudes`' (its `TECHNICAL.md`).

## 1. The model

Ranking declares subject types and kinds and computes its aggregates with
`attitudes-agg`, reading `rating.scores@1` when the prior is a scale. No
state of its own; contract tests are attitude fixtures.

```
current(ranking.prefer) ─► ranking.fit-author (per author) ─► ranking.as-rating, split
                        └► ranking.fit (pooled under a lens) ─┐
current(ranking.tier) or rating.scores@1 ─► prior ────────────┴► ranking.fused ─► ranking.topk
                                                                   └► ranking.worklist
```

## 2. Subjects and kinds

Keys are the first 128 bits of BLAKE3 in base32 (26 characters).

| Subject type | refs | key |
|---|---|---|
| `ranking.ranking` | [criterion]? | H(creator key, nonce); the nonce in the body |
| `ranking.entry` | [ranking, subject] | H(ranking, subject) (F-RNK-3) |
| `ranking.pair` | [ranking, a, b], a < b by id | H(ranking, a, b), so authors meet on it |

| Kind | Subject | Value | Counts when |
|---|---|---|---|
| `ranking.frame` | ranking | title, criterion text, entry policy, prior: none, tiers, or {scale, dim?} | its author is the creator |
| `ranking.include` | entry | in or out | the creator, or any author when the policy is open |
| `ranking.prefer` | pair | `a`, `b` or `equal` | both entries in |
| `ranking.tier` | entry | S..F, read as 6..0 | entry in, prior is tiers |

Ordering the pair by id makes F-PRF-2 the newest-per-author rule.

## 3. The fit, and why this engine

`PairwiseFit` from `../computenet` `demo/alignment`, ported exactly:
Bradley–Terry, a win is 1, equal is ½ each. From scratch, all `s = 1`,
sweeps in id order of `next_i = (wins_i + 0.5) / (1/(s_i+1) + Σ_j
n_ij/(s_i+s_j))` until the largest relative change < 1e-9 or 1000 sweeps;
rescale to geometric mean 1 over the fitted entries.

- **`ranking.fit-author@1`**: the fit over one author's preferences, per
  author (voice included). **`ranking.as-rating@1`**: its `v = 1 +
  8s/(1+s)`, clamped to [1, 9], in thousandths: the old bridge.
- **`ranking.fit@1`**: the same fit over all counted preferences, each
  weighted by its author's lens weight (milli) in `wins` and `n_ij`.
- **split**: an entry whose as-rating values, over the authors who compared
  it, have n ≥ 2 and sample stdev ≥ 2.0, as `../rating`'s split.

Why Bradley–Terry from scratch: authors' logs share no arrival order, and
in stage 5 each home sees them arrive differently. `demo/backlog-triage`'s
elo, glicko, trueskill and wenglin update in arrival order, so two homes
would disagree (F-PRF-5, `../attitudes` F-AGG-1). Its mean and wilson are
order-free but ignore opponent strength: beating the last item counts as
much as beating the first. Bradley–Terry is order-free, weighs opponents,
and infers through chains (a > b, b > c says something of a and c). A warm
start, as ComputeNet's `bt` did, is an engine optimisation and must give
the same thousandths as the cold fit.

## 4. Prior, fusion, top-k

`demo/tiering`'s `Tiering.fuse` and cutoffs, ported, with one change: the
preference signal is the fit, not a mean of ±1.

- **prior** in [0, 1]: tiers, lens-weighted mean / 6; a scale's
  `override or score` / 9; a dimension's mean, (mean − 1)/8.
- **pref** = s/(1+s): the chance of beating an entry of strength 1.
- **`ranking.fused@1`** = 0.7·prior + 0.3·pref; one signal alone is used
  alone; none is null. Tier label: ≥ 0.85 S, 0.70 A, 0.55 B, 0.40 C, 0.25
  D, 0.10 E, else F. Order by fused descending, then comparisons
  descending, then entry id.
- **`ranking.topk@1`**(k): per entry `σ = 1/sqrt(I)`, `I = Σ_j n_ij p_ij
  (1−p_ij) + q(1−q)` with `p_ij = s_i/(s_i+s_j)`, `q = s/(1+s)` (the
  virtual game of the 0.5 term). Its fused interval puts `ln s ± 2σ`
  through the blend; a missing signal spans [0, 1]. One of the top k is
  `sure` when its low end beats the high end of every entry outside the
  k, else `likely`.

## 5. The worklist and roles

`ranking.worklist@1` gives `(pair, need, reason, priority)`. Per taker:
first `cover` (F-WRK-1): their two least-compared entries not yet judged
together, ties by H(taker, entry), until each entry is in two of theirs.
Then `compare` (F-WRK-2): pairs the taker has not judged where at least
one entry is `likely` in top-k or a neighbour of the k-th place, priority
`1000 · 4 p_ij(1−p_ij) / (1 + n_ij)`, ties by H(taker, pair). Space-wide,
`split` entries are listed too. A taker's view holds pairs only (F-WRK-3).

The `comparer` role states `ranking.prefer` in its own agent voice for
`cover` and `compare` items. Each ask holds the criterion and the two entries, never a strength,
place or other preference. A coding agent may `draft` instead (F-AGT-2).

## 6. The interface

`ranking.wit` (proposal):

- `open-ranking(space, frame) -> ranking`; `add`, `remove(ranking, list<subject>)`.
- `prefer(ranking, a, b, a | b | equal, voice | draft)`; `tier(ranking, subject, tier, voice | draft)`.
- `order(ranking, lens) -> list<row>`; `top(ranking, lens, k) -> list<row>`.
- `own(ranking, author) -> list<(subject, place, milli)>` (F-ORD-4).
- `next-pairs(ranking, lens, taker, count)`; event `order-changed(ranking)`.

Triage calls `open-ranking`, `add` and `top`. Rating never reads ranking.

## 7. What ranking needs, and what is proven

| # | From | Need | Today |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, lenses, claims | proposed |
| N2 | rating | `rating.scores@1` and cells, linked as a crate | `../rating` TECHNICAL section 3 |
| N3 | agent layer | a tool-less session for the comparer | `../agentic-harness` |

Proven in ComputeNet: `PairwiseFit`, `Tiering`'s fusion, the `/triage`
worklist. New: pooled lens weights, top-k confidence, pair priority.

## 8. Open questions

- **Q1 Preference signal.** s/(1+s) replaces tiering's mean ±1 in the
  0.7/0.3 blend. Keep 0.7/0.3 when the prior is a rating score?
- **Q2 Group fit.** Pooled weighted preferences (proposed, handles partial
  coverage), or a mean of per-author log strengths (one author, one voice)?
- **Q3 Confidence.** The 2σ Fisher rule, or a seeded bootstrap (dearer)?
- **Q4 What the worklist leaks.** Offering close pairs hints that they
  are close. Accept, or keep cover-only for people?
