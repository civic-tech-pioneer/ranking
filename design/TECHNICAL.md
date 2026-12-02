# Ranking: technical

How ranking does what `FUNCTIONAL.md` says. C3 names are fixed in `wit/world.wit`; section 8 holds the remaining
question for P4. Store,
drafts, lenses and claims are `../attitudes`' (its `TECHNICAL.md`).

## 1. The model

Ranking declares subject types and kinds and computes its aggregates with
`attitudes-agg`, reading only its own kinds (`../attitudes` F-AGG-4). Ranking keeps a private index of ranking, entry and pair subject ids because
C1 has `get(id)` but no subject enumeration call. Preferences, frames and
membership remain attitudes; the index holds no judgement. This is a C1
limit and must be reconciled if subjects are deleted outside ranking.
Contract tests are attitude fixtures.

```
current(ranking.prefer) ─► ranking.fit-author (per author) ─► ranking.own-score, split
                        └► ranking.fit (pooled under a lens) ─┐
current(ranking.tier) or current(ranking.prior) ─► prior ─────┴► ranking.fused ─► ranking.topk
                                                                   └► ranking.worklist
```

Every aggregate takes the reader's lens, basis included: an attitude
outside the lens's voices or basis is not read.

## 2. Subjects and kinds

C1 assigns subject ids (`kind:seq`); ranking stores the returned ids in its
private index. Pair and membership identity is canonical within that index.

| Subject type | refs | key |
|---|---|---|
| `ranking.ranking` | [criterion subject]? | C1 assigned id; the body holds the criterion |
| `ranking.item` | [ranking] | C1 assigned id; title, and a body holding the optional text and link (F-RNK-5) |
| `ranking.entry` | [ranking, subject] | one C1 id per (ranking, subject) (F-RNK-3) |
| `ranking.pair` | [ranking, a, b], a < b by id | one C1 id per (ranking, sorted a, sorted b), so authors meet on it |

| Kind | Subject | Value | Counts when |
|---|---|---|---|
| `ranking.frame` | ranking | title, criterion text, entry policy, prior: `none`, `tiers` or `stated`; judges: voices; roles; archived | its author is the creator |
| `ranking.include` | entry | in or out | the creator, or any author when the policy is open |
| `ranking.prefer` | pair | `a`, `b` or `equal` | both entries in; an `assessment` only from a voice the frame lists as judge |
| `ranking.tier` | entry | S..F, read as 6..0 | entry in, prior is `tiers` |
| `ranking.prior` | entry | per-mille 0..1000, and a label | entry in, prior is `stated`, its author is the creator |

Ordering the pair by id makes F-PRF-2 the newest-per-author rule. An own
entry is a `ranking.item` plus its `ranking.entry`; it is an entry like
any other. A `ranking.prior` stated by a mod or agent for the creator is
the creator's attitude in that voice, or a draft the creator confirms; its
`prov` names the mod and the source it read (`../attitudes` F-ATT-3).
Ranking reads only the value.

Basis follows `../attitudes` F-ATT-5: a person's preferences are opinions
unless they say otherwise, the comparer role states opinions, the judge
role and enabled outside judges state assessments.

## 3. The fit, and why this engine

`PairwiseFit` from `../computenet` `demo/alignment`, ported exactly:
Bradley–Terry, a win is 1, equal is ½ each. From scratch, all `s = 1`,
sweeps in id order of `next_i = (wins_i + 0.5) / (1/(s_i+1) + Σ_j
n_ij/(s_i+s_j))` until the largest relative change < 1e-9 or 1000 sweeps;
rescale to geometric mean 1 over the fitted entries.

- **`ranking.fit-author@1`**: the fit over one author's preferences in the
  lens's basis, per author (voice included).
- **`ranking.own-score@1`**: the author's own fit on 1 to 9 (F-ORD-4),
  `v = 1 + 8s/(1+s)`, clamped to [1, 9], in thousandths.
- **`ranking.fit@1`**: the same fit over all counted preferences, each
  weighted by its author's lens weight (milli) in `wins` and `n_ij`.
- **split**: an entry whose own scores, over the authors in the lens who
  compared it, have n ≥ 2 and sample stdev ≥ 2.0 on the 1 to 9 line.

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

- **prior** in [0, 1]: with `tiers`, the lens-weighted mean tier / 6; with
  `stated`, the lens-weighted mean of the counted `ranking.prior` values
  / 1000. Both enter the fusion the same way.
- **pref** = s/(1+s): the chance of beating an entry of strength 1.
- **`ranking.fused@1`** = 0.7·prior + 0.3·pref; one signal alone is used
  alone; none is null. Tier label: ≥ 0.85 S, 0.70 A, 0.55 B, 0.40 C, 0.25
  D, 0.10 E, else F. Order by fused descending, then comparisons
  descending, then entry id.
- **`ranking.topk@1`**(k): per entry `σ = 1/sqrt(I)`, `I = Σ_j n_ij p_ij
  (1−p_ij) + q(1−q)` with `p_ij = s_i/(s_i+s_j)`, `q = s/(1+s)` (the
  virtual game of the 0.5 term). Its fused interval puts `ln s ± 2σ`
  through the blend; when only preferences exist, the interval is the
  preference interval. An entry with neither signal appears after compared entries
  with unknown strength; if any such entry is outside the top k, no entry is sure. One of the top k is
  `sure` when its low end beats the high end of every entry outside the
  k, else `likely`.

## 5. The worklist and roles

`ranking.worklist@1` gives `(pair, need, reason, priority)`. Per taker:
first `cover` (F-WRK-1): an unjudged pair touching an entry with fewer than
two comparisons by that taker, ties by H(taker, pair), until each entry is
in two of theirs. Priority is `10000 − (c_a + c_b)`, where each `c` is the
taker's comparison count; for `self`, pending drafts also count as judged.
Then `compare` (F-WRK-2): pairs the taker has not judged where at least
one entry is `likely` in top-k or a neighbour of the k-th place, priority
`1000 · 4 p_ij(1−p_ij) / (1 + n_ij)`, ties by H(taker, pair). A taker's
view holds pairs only (F-WRK-3). A separate space-wide split queue is
deferred beyond P3.

- **`comparer`** states `ranking.prefer` as an opinion in its own agent
  voice for `cover` and `compare` items.
- **`judge`** states `ranking.prefer` as an assessment of the criterion,
  in its own voice, for the same items; it runs only on a ranking whose
  frame lists it (F-AGT-4).

Each ask holds the criterion and the two entries, never a strength, place
or other preference. A coding agent may `draft` instead (F-AGT-2). An
outside judge is a voice the frame lists, calling the toolset (section 6).

## 6. The interface

`wit/world.wit` is C3 as built. It covers the page's actions (F-API-1)
within P3 and reserves P4's tier and prior signatures:

- `list(space)`, `open-ranking(space, frame)`, `set-frame(ranking, frame)`,
  `archive(ranking)`.
- `entries(ranking)`, `add(ranking, subjects)`, `create-entry(ranking, title, body, link)`,
  `remove(ranking, subjects)`.
- `prefer(ranking, a, b, choice, basis, mode)`; `tier` and `prior`
  return `unsupported` until P4. `mode` is state or draft, never a caller
  voice. A person's page preference is always a draft.
- `order(ranking, lens)`, `top(ranking, lens, k)`,
  `own(ranking, author, lens)`, `next-pairs(ranking, lens, taker, count)`.
- `inspect(ranking, target, lens)` returns current attitudes and pending
  drafts with author, voice, basis, state and provenance. C1 has no history
  or retracted-attitudes call ([attitudes#29](https://github.com/civic-tech-pioneer/attitudes/issues/29));
  retraction is done on the attitudes page.
- `pending-drafts(ranking)` returns every pending pair draft of the ranking
  that ranking can read (all are in ranking's voice; C1 cannot tell which
  C3 caller made one). The page links to Attitudes for confirmation.
- `open-attitudes()` opens the Attitudes page through the host manager's
  `open-page` call, for draft confirmation, role enablement, retraction and
  demo replay. This adds the host `manage` grant.
- `run-role(ranking, role, profile, lens)` and
  `complete-role(ranking, role, pair)` delegate the session to attitudes.
- Event `order-changed(ranking)` is re-emitted when C1 changes.

The same interface serves the ranking page and other mods through watane's
mod-to-mod calls. The MCP toolset waits for VISION step 4. Every call returns
`result<..., string>` and receives the immediate host caller identity.

### C3 as built for S249

`wit/world.wit` fixes C3 records and signatures. All calls return `result` values.
`frame.top-k` defaults to five when zero. `lens.basis` is `opinions`,
`assessments` or `both`; an empty `lens.voices` includes all unmuted voices,
and `voice-weight.milli` defaults to 1000. `tier` and `prior` are reserved
for P4 and return `unsupported` in P3. A pair's refs are `[ranking, a, b]`
with `a < b` by subject id. The pair title and body contain the blind ask:
the criterion and both entries, with title and body, and no fit or score.

Attitudes owns sessions: ranking declares `comparer` and `judge` roles through
`declare-role`, and calls `run-role` and `complete-role` for enabled roles.
Attitudes writes in `agent:<ranking identity>/<role>/<profile>`; ranking
never starts sessions. The participant enables roles through the attitudes
page's `enable-role`. A person's page preference is a draft, confirmed or
declined there. `inspect` reads C1 `current` and `drafts`, including pending
drafts. A declined item writes nothing. C1 exposes neither history nor retracted attitudes;
these remain a known limit ([attitudes#29](https://github.com/civic-tech-pioneer/attitudes/issues/29)).
The ranking page links there for retraction. The end-to-end role check runs
against attitudes main (including S250) and verifies the blind ask, two
comparers, judge, and a decline that writes no preference.

The caller supplies a `mode` (`state` or `draft`), never a voice.
Ranking passes its own immediate mod voice to C1 for drafts; the attitudes
page confirms a person's draft in `self`. A role result uses the role voice
set by attitudes. C1 stamps ranking as the immediate caller for an external
mod; section 9 records this attribution limit.

## 7. What ranking needs, and what is proven

| # | From | Need | Today |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, `basis`, lenses, claims, the UI kit | C1 and S250 on main; role flow checked |
| N2 | agent layer | tool-less sessions for the comparer and the judge | `../agentic-harness` |
| N3 | watane | a mod's interface as an MCP toolset for outside agents | `spec/TECHNICAL.md`, agent to host, `/mcp/<toolset>` |

Proven in ComputeNet: `PairwiseFit`, `Tiering`'s fusion, the `/triage`
worklist. New: pooled lens weights, the basis lens, stated priors, top-k
confidence, pair priority.

## 8. Open question and S249 rulings

- **Q1 Blend weight.** s/(1+s) replaces tiering's mean ±1 in the 0.7/0.3
  blend. Keep 0.7/0.3 for both stated priors and tiers, or weigh a stated
  prior differently from the authors' tiers?
- **Q2 Group fit: resolved S249.** Pooled weighted preferences handle partial coverage.
- **Q3 Confidence: resolved S249.** Use the deterministic 2σ Fisher rule.
- **Q4 Worklist hint: resolved S249.** Offer close pairs; the taker's page
  hides strengths, places and other preferences.


## 9. C1 limits found during S249 build

- The host exposes no read of a capability's own installed identity. The
  `local/ranking` kind and voice constants work in watane-dev but an install
  under another publisher cannot declare or write them. This affects every
  capability until the host or C1 supplies own identity; ranking does not
  substitute a caller-controlled string.
- Ranking holds the host Manage grant solely to open the Attitudes page.
  A compromised ranking would inherit wider manager powers; C3 does not
  expose those operations, but the host grant itself is broader than this
  page action.
- FUNCTIONAL F-API-1 and F-PRF-3 promise retraction through ranking, and
  F-APP-K4 promises history and retracted preferences in inspection. C1 has
  no history or retracted-attitudes read. These remain unmet until
  [attitudes#29](https://github.com/civic-tech-pioneer/attitudes/issues/29);
  the page directs retraction to Attitudes.

- C1 `get(id)` has no subject enumeration call. Ranking keeps a private id
  index for its ranking, entry and pair subjects, and reads all judgements
  through `current` and `drafts`. Subject deletion outside ranking would
  leave a stale index entry; the current C1 has no delete subject call.
- The demo replays from the attitudes page, not from ranking's page.
  Ranking ships a cassette for one pair in the form the attitudes page
  reads for `owner.replay(space, identity, name, item, value)`, and opens
  that page for the participant to mark the demo space and replay there. The ranking
  page then shows the live result. The handoff is a known limit tracked as
  [attitudes#31](https://github.com/civic-tech-pioneer/attitudes/issues/31).
  Ranking never writes recorded preferences in its own voice.
- The shipped cassette currently contains one comparer answer for one pair;
  it does not yet demonstrate two comparers making the top five sure.
- The ranking list does not yet show each ranking's top three, and the page
  shows certainty as text without an interval band or side-by-side author
  column. These presentation gaps remain after the P3 core flow.
- An external mod calling C3 reaches C1 through ranking's mod identity.
  C1 stamps that immediate identity as the attitude voice. C3 rejects an
  external caller's direct preference with `external_voice_unavailable`;
  it may still submit a draft for the participant. The S249 story tests
  external `add`, which is unaffected. Direct external preference
  attribution remains a known limit until C3 and C1 have checked delegation.
  Pending drafts share ranking's voice, so the page and the `self` worklist
  cannot distinguish Fay's draft from one an importer submitted.
- A page refresh failure can drop a refresh queued during that call. The
  page recovers on the next event or click.
- A comparer may decline by leaving its role item unanswered. C1 records no
  declined attitude, so inspection can show pending drafts but cannot show a
  historical decline; the worklist will offer the pair again after the claim
  expires. This is part of the inspection gap tracked by
  [attitudes#29](https://github.com/civic-tech-pioneer/attitudes/issues/29).
