# Ranking: technical

How ranking does what `FUNCTIONAL.md` says. C3 names are fixed in `wit/world.wit`; section 8 holds
the decisions in force. Store, drafts, lenses and claims are attitudes'.

## 1. The model

Realises: F-AGT-5

Ranking declares subject types and kinds and computes its aggregates with
`attitudes-agg`, reading only its own kinds (attitudes `F-AGG-4`). Ranking keeps a private index of ranking, entry and pair subject ids because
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

Realises: F-RNK-1, F-RNK-2, F-RNK-3, F-RNK-5, F-RNK-6, F-PRF-1, F-PRF-2, F-PRF-4, F-PRF-6, F-PF-2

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
| `ranking.prior` | entry | per-mille 0..1000, a label and its source: JSON `{"per_mille": n, "label": s, "source": s}` | entry in, prior is `stated`; the person's prior overrides agent priors under people first |
| `ranking.pin` | entry | `in` or `out` | entry in; a person pin fixes the people-first place, while an agent pin affects its agent order |

The frame's value carries `prior` beside the C3 `frame` record's fields; a frame without it reads
as `none`. `set-frame` and `archive` keep the stored choice, so a caller that does not know priors
never resets it. The page states tiers and priors directly as the person through C1 `state-as`.
An external mod may state as the person or as its own agent voice when the participant granted
that action to ranking. Under
`tiers` each author's newest tier in each of their voices counts by its lens weight (current
state per author and voice, as attitudes keeps it; one author never replaces another's); under
`stated` only the ranking creator's `self` prior and agents' priors in this home count.
The creator's prior overrides agent priors in people first; other lenses combine
these eligible authors' priors according to their lens weights.
A read asks C1 for `ranking.tier` or `ranking.prior` only when the frame chose it, so a participant
who approved only the eight other kinds keeps a working ranking with prior `none`; choosing a prior
needs that kind approved on Attitudes (`not_granted` without it). `choose-prior`
checks that read grant before storing the choice. If a stored choice later loses
its grant, ranking reads use `none` as the effective prior, without reading or
counting that kind. `chosen-prior` still returns the stored choice; the page's
`view-version` reports the unreadable kind so the page shows one fallback notice
and an effective `none` selection.

Ordering the pair by id makes F-PRF-2 the newest-per-author rule. An own
entry is a `ranking.item` plus its `ranking.entry`; it is an entry like
any other. A `ranking.prior` stated by a mod or agent for the creator
counts immediately when the needed C1 grant exists; its value names the source it read
(attitudes `F-ATT-3`).
Ranking reads only the value.

Basis follows attitudes `F-ATT-5`: a person's preferences are opinions
unless they say otherwise, the comparer role states opinions, the judge
role states assessments. A direct agent assessment counts only when the
frame lists that judge voice; an outside caller may also use the legacy draft calls.

## 3. The fit, and why this engine

Realises: F-ORD-3, F-ORD-4, F-PRF-5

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
in a shared space each home sees them arrive differently. `demo/backlog-triage`'s
elo, glicko, trueskill and wenglin update in arrival order, so two homes
would disagree (F-PRF-5, attitudes `F-AGG-1`). Its mean and wilson are
order-free but ignore opponent strength: beating the last item counts as
much as beating the first. Bradley–Terry is order-free, weighs opponents,
and infers through chains (a > b, b > c says something of a and c). A warm
start, as ComputeNet's `bt` did, is an engine optimisation and must give
the same thousandths as the cold fit.

## 4. Prior, fusion, top-k

Realises: F-ORD-1, F-ORD-2, F-ORD-5, F-RNK-4, F-PF-1, F-PF-2, F-PF-3

People first (F-PF-1 to F-PF-3) starts with the agents' fused order under the
chosen basis, weights and voices; a person's preference supplies a constraint,
not an extra Bradley–Terry vote in that fit. The reserved `people-first` voice token
selects the constrained order while the remaining voice selectors still choose
the signal. Each current person's `ranking.prefer` supplies one directed
relation; `equal` supplies none. Current `ranking.pin` values on entry subjects
place pinned entries before unpinned entries. An `out` value or retraction
removes the pin. The constrained order is deterministic from the current set,
not the sequence numbers. Agent pins reorder the agent base under people first
and lenses that name agents (`agents` or one agent voice). A lens with no voices
named does not read or count pins, including agent pins. When statements conflict, a deterministic resolution
keeps pin precedence, accepts feasible relations in subject-id order, and marks
affected entries split. For up to 16 entries, a subset search chooses the
minimum number of pairwise inversions from the agents' order. For larger
boards, block moves, candidate insertion checks and search visits total at most
1024 steps, counted rather than timed; this bounds memory linearly in the
board and relation graph. Each candidate or search visit costs O(n²) for
inversion counting, plus a scan of the relation graph. `fixed_places`
traverses the accepted graph twice per entry, so its work grows with the board
and edge count even though its working memory remains linear. The 100-entry
host bound is measured. Accepted risks R2.2 and R3.1: larger boards have no
stated time bound; with 40 late person relations, native measurements at 500,
1000, 2000 and 4000 entries were 23 ms, 79 ms, 322 ms and 1.19 s. Fewest
moves means fewest moves within that deterministic search budget. If the budget
runs out, the result is the best feasible order found from forward, reverse
and winners-up topological starting orders and the bounded insertion search.
Every accepted relation and pin still holds. When orders tie on moves, prefer
the order that raises winners of person relations that cross the agents'
order; relations the agents already satisfied and pins do not enter this tie
score. This tie-break is best-effort within the fixed step budget. A winner
and its crossed entry can move together to the crossed entry's original
neighbourhood on boards up to the 100-entry host bound. Other equal-move ties
may remain after the budget. The dragged entry rises rather than sending the
entry it crosses to the bottom when an equal-move order is found. Remaining
ties use entry order. Person relations and pins pass through the lens
basis, voice, mute, and judge filters before they constrain the order. A member
whose C1 statement has voice `self` and a non-`agent:` author can move the order
in a shared space; `review` rows are offered only for author `self`. Pins and
relations control place, not fused score; `row.score-milli` and standings' fused
fields remain the underlying agents-and-prior signal. Top and standings apply
the same constrained order, with pinned and fully fixed places marked `sure`.
Under people first, `order` and `top` also include an entry with no score after
the pinned and scored entries, with row score zero and an empty certainty.

`demo/tiering`'s `Tiering.fuse` and cutoffs, ported, with one change: the
preference signal is the fit, not a mean of ±1.

- **prior** in [0, 1]: with `tiers`, the lens-weighted mean tier / 6 over each
  author's newest tier per voice; with `stated`, the lens-weighted mean of the counted
  `ranking.prior` values / 1000. Both enter the fusion the same way; the kind
  the frame did not choose is not read. Its label is the stated label, or the
  letter nearest the mean tier.
- **pref** = s/(1+s): the chance of beating an entry of strength 1.
- **`ranking.fused@1`** = 0.7·prior + 0.3·pref; one signal alone is used
  alone; none is null. Tier label: ≥ 0.85 S, 0.70 A, 0.55 B, 0.40 C, 0.25
  D, 0.10 E, else F. Order by fused (in thousandths) descending, entries
  with neither signal last, then comparisons descending, then entry id. Only an entry with a
  signal has a place (F-ORD-1): `order` and `top` list placed entries only, and `standings`
  lists the rest last, with no fused score and no certainty. With
  prior `none` the fused score is s/(1+s), the preference signal alone.
- **`ranking.topk@1`**(k): per entry `σ = 1/sqrt(I)`, `I = Σ_j n_ij p_ij
  (1−p_ij) + q(1−q)` with `p_ij = s_i/(s_i+s_j)`, `q = s/(1+s)` (the
  virtual game of the 0.5 term). Its fused interval puts `ln s ± 2σ`
  through the blend; when only preferences exist, the interval is the
  preference interval. An entry with a prior and no comparisons takes the
  interval of strength 1 with no games (`σ = 2`) through the blend, widened
  to hold its point (the prior alone): comparisons to come can still move it. An entry with neither signal appears after compared entries
  with unknown strength; if any such entry is outside the top k, no entry is sure. One of the top k is
  `sure` when its low end beats the high end of every entry outside the
  k, else `likely`.

## 5. The worklist and roles

Realises: F-WRK-1, F-WRK-2, F-WRK-3, F-AGT-1, F-AGT-3, F-AGT-4, F-PF-4

F-PF-4 adds a `need: review` pair to `next-pairs` for taker `self` under
people first when the agents' sure order contradicts a current person's
relation or pin. Its reason is `relation` or `pin`. Direct votes use the 2σ
Wilson lower bound above one half; otherwise the agents' fused 2σ bands must
not overlap. The statement remains in force until retracted. A comparer gets
no such question or disclosure of another author's preference.

`ranking.worklist@1` gives `(pair, need, reason, priority)`. A pair is created
when first offered and its id is cached under a key for that pair, with a
commit retry if two readers offer it together. `next-pairs` never writes
`ranking-index`. A preference indexes its pair once; a role turn uses a bounded
retry on `Conflict`, reading the index again on each attempt. Per taker:
first `cover` (F-WRK-1): an unjudged pair touching an entry with fewer than
two comparisons by that taker, ties by H(taker, pair), until each entry is
in two of theirs. Priority is `10000 − (c_a + c_b)`, where each `c` is the
taker's comparison count; for `self`, pending drafts also count as judged.
`next-pairs-excluding` leaves named item subjects (the `a` and `b` of a pair)
out of offered pairs, the cover phase's two-comparison count, and the fused
order used for refinement. It otherwise uses the same worklist as
`next-pairs`. Both calls return at most 100 pairs, even for a larger count.
The original call and its ABI remain available to existing consumers.
Then `compare` (F-WRK-2): pairs the taker has not judged where at least
one entry is `likely` in top-k or a neighbour of the k-th place, priority
`1000 · 4 p_ij(1−p_ij) / (1 + n_ij)`, ties by H(taker, pair). A taker's
view holds pairs only (F-WRK-3). There is no space-wide split queue.

- **`comparer`** states `ranking.prefer` as an opinion in its own agent
  voice for `cover` and `compare` items.
- **`judge`** states `ranking.prefer` as an assessment of the criterion,
  in its own voice, for the same items; it runs only on a ranking whose
  frame lists it (F-AGT-4).

Each ask holds the criterion and the two entries, never a strength, place
or other preference. A coding agent submits drafts through the toolset (F-AGT-2), and so does an
outside judge.
The legacy MCP calls still submit drafts. `prefer-as`, `tier-as`, `prior-as`,
`pin-as`, and `retract-as` make direct statements through ranking's C1 grant;
the host supplies the immediate mod identity for attribution.
The page's film demo refreshes the seeded ranking after `run-demo`, waits for
that refresh, then makes one awaited comparer turn and refreshes the order.

## 6. The interface

Realises: F-API-1, F-PRF-3, F-AGT-2, F-AGT-6, F-AGT-7, F-AGT-8

The page recopies Attitudes' shared `LensSwitch` with its `people-first` choice. Its
ranking display calls `order`, `top`, `own`, `standings`, `next-pairs`, and ladder
`inspect` with that C3 lens. Per-entry `inspect` for pin, tier and prior state,
and the tier and prior `standings` read, use the full lens so a person's own input
stays editable while viewing agents;
an untouched prior field uses the person's own current prior, or stays empty.
A prior field counts as touched while focused or while it holds typed text.
Accepted RA2.3: an outside update
that reorders prior rows can still remove the focused row and lose the caret.
pair-answer authorization likewise reads that person's answers across lenses.
Each refresh uses `entry-inspections` for all included items' current
`ranking.pin`, tier and prior rows in one call. It groups the same checked
rows as `inspect(ranking, ranking, lens)` by entry; empty entries are included.
Preference rows on pair subjects are not part of this grouped entry read.
If the grouped call fails, the page retains its previous rows and shows one
refresh error. When its rows differ from a separate entries read, the page
uses the rows received and retains previous rows for missing entries.
This read includes every entry's current `ranking.pin` row, including when
the chosen prior is `none`. The
ladder marks a current `in` pin and offers `api.pin-as` with `voice: self` to pin
or unpin immediately; the mark can reflect any current person pin that passes the
frame's mute and judge gates, while the button and review wording use only this
person's own pin. Entry inspection shows
the pin row and links to Attitudes with the exact subject and kind. A
`next-pairs` row with `need: review` is a separate question, never a blind
comparison. Its `reason` identifies a relation or pin; the page resolves the
person's current statement through inspection and links to retract it. A
refresh removes the question when C3 no longer returns it. The ladder's
certainty is C3's, including `sure` for pins and relation-fixed entries.
Action notices stay beside their controls through reads and changed events, and
the page scrolls a moved tier, prior or pin notice into view after the action,
unless that would move Retract under the pressed control. A comparison refusal
below the viewport is likewise brought into view without moving it under the
pressed control. A person's wheel,
touch, key or scroll cancels a pending reveal. Counted comparison notices stay under
the pair and do not trigger a reveal. The pair area holds its height while a
Counted comparison notice stands. A Counted notice's Retract takes no input
until one second after the action's refresh finishes. Tier and prior failures
show beside the control used.
Pin, unpin, refused pin and Retract feedback covers the figures of its own
standing row without changing row height or covering its title, Pin button or
another row. Without feedback, each row keeps main's height and title, mark,
Pin and figures positions at 375 and 1280 px. The notice box takes only its
text's height, and Retract keeps its main-sized control. The compact access
refusal and link fit over the figures at 375 px.
The comparison card always holds one result line under Equal; a longer notice
lies whole over the card's edge and the gap and heading below, never over a
control. Long comparison titles may end visually in an ellipsis after two lines;
the pair and the notice's accessible text retain the full titles. Tier and prior
feedback stays under its control. Each notice keeps one live region and focus
stays on the control. A missing-access refusal clears after a successful read
only when its own read kind was unreadable and then becomes readable; write-only
and comparison refusals stay until the next action. A Prior-choice refusal uses
the tier or prior read it was refused for. A later refresh can establish that
the read is now missing, even if the refusal was write-only when pressed. If the read returns while write access remains missing, that refusal clears; another press is refused again. A successful
pin notice ends four seconds after its refresh, or sooner when its row's
figures change, but waits while its notice is hovered by a mouse or focused. Hidden figures
remain in the accessibility tree. Retract inside the notice does not open the row.
At 719 px and narrower, a moved row shows the short label (for example,
`Down 10`); its one live region reads the full `Down 10 places`.
Known limits: a standing refusal covers another person's change to that row;
at 200% text a pin notice can overlap the edge of its own title or Pin control.
Known limit R1.2: a press within about 200 ms of a reply can be dropped during
refresh, and revealing a comparison refusal below the fold may scroll 412 px,
as on main.
An event received before an action's reply is covered by its following read.
The page reads `view-version` before and after that read. A changed mark
proves that the data calls may have crossed a write, so it rereads. For events
after the read, it compares one page mark covering the frame, entries and their
text, preferences, pins, all tiers and priors, pending drafts, unreadable kinds,
and the sidebar list. The opaque mark holds a whole-page part and a selected-board
part, both compared as exact text. For another ranking in the space it marks only
the frame and included-entry count shown in the sidebar, so a comparison there
does not refresh this page. If only the whole-page part changes, the page reads
`list` for the sidebar. A selected-board change rereads the full page. An
unchanged mark proves those events are already covered.
It batches simultaneous changed events into one check and refreshes an open
Inspection after a change. A
failed read has no coverage proof, and a refused action still refreshes for an
event it saw. Draft Top and prior fields stay owned by the person's input while
these reads settle. This avoids inferring coverage from a clock or event count.
Refused pin and comparison actions report beside their controls, as tier and
prior already do. A stored action with a failed read reports one local Saved
notice; the stale tier or prior status is hidden or labelled previous until a
successful read. Pin visibly waits for its call to finish.
Within one tab, Judge or Mute writes the stored frame with only that voice
change. It also updates that list in the draft if the person typed in it;
other typed fields stay unsaved. A refused toggle leaves the draft unchanged.
Frame writes across tabs are last-writer-wins.
A weight on an agent statement is keyed by its exact voice, never its author.
Accepted RA2.2: a `self` weight applies to every person statement in voice
`self` in a shared space, including other members' statements.

`wit/world.wit` is Cr-async, the async ABI of C3 on `watane:host@0.2.0`. Every callable
`mods:ranking/api@0.2.1` function is async and keeps C3's meaning. It covers the page's actions (F-API-1):

- `list(space)`, `open-ranking(space, frame)`, `set-frame(ranking, frame)`,
  `archive(ranking)`. The page governs every ranking; a mod or agent governs the rankings it
  opened: `set-frame`, `archive`, `choose-prior`, and `add`, `create-entry` and `remove`
  on a closed frame. Any other caller gets `creator_page_only`; a ranking that does not exist is
  `ranking_missing` for every caller. Ranking keeps the opener's
  identity in its index; the creator stays the participant (`self`, section 2), so
  `ranking-record.creator` reads `self`. `open-ranking` from the same caller with the same space
  and an equal frame (top-k 0 read as five) returns the open ranking it opened before and writes
  nothing; an archived or changed frame no longer matches.
- `entries(ranking)` (by subject number), `add(ranking, subjects)`,
  `create-entry(ranking, title, body, link)` (the item's body is the body, then the link as its
  own last line, with no empty line), `remove(ranking, subjects)`.
- `prefer(ranking, a, b, choice, basis, mode)`, `tier(ranking, subject,
  tier, mode)`, `prior(ranking, subject, per-mille, label, source, mode)`.
  `pin(ranking, subject, pinned, mode)` drafts a `ranking.pin` on the entry.
  These legacy draft calls retain their behavior. The existing
  `lens` record and call signatures stay fixed; `people-first` in `lens.voices`
  opts into the constrained order for `order`, `top` and `standings`.
  `mode` is state or draft, never a caller voice; the legacy calls write drafts,
  and an external caller that asks for state is refused. A prefer or tier draft's provenance source is `ranking` for the
  page and the caller's identity for a mod or agent. A prior's provenance
  source is the page's `source` (default `ranking page`), or
  `<caller identity>: <source>` for a mod or agent, which must name one.
- `prefer-as`, `tier-as`, `prior-as`, `pin-as` state immediately through C1
  `state-as`; `retract-as` removes that caller's current person or agent
  statement through C1 `retract-as`. `voice` is `self` or `agent`; a mod
  cannot supply an arbitrary attribution name. C1 records the immediate
  caller's mod identity. C1 requires self-state consent for `voice: self`;
  agent voice needs the write grant but has no separate agent-state grant.
  `prior-as` on a shared space may return C1's `agent_voice_not_shared`.
  `prefer-as` also checks state authority before creating a new pair. A granted mod may state as the
  person without a fresh page action. The page uses `voice: self`, shows
  `Counted.` after success, and offers direct retraction. The previous
  draft calls remain available to mods and agents.
- `retract-as(ranking, a, b, kind, voice)` takes the two entry ids in either
  order for `prefer`; `b` is absent for tier, prior and pin. It refuses a
  missing second entry or an unexpected second entry by name. A matching
  current statement must exist for the page caller; otherwise it returns
  `statement_missing`. Mod callers keep the earlier idempotent result when
  their statement is already absent, so a concurrent Attitudes retraction
  cannot block an importing mod's reload.
- `replace-agent-set(ranking, priors, preferences)` takes the whole calling mod's
  agent set for this ranking. Ranking checks its own installed identity first,
  uses that identity's kind getters and `own_source` for the C1 authority probe,
  and derives its agent voice from the same `voice()` helper as direct calls.
  The host supplies the calling mod identity separately; page and outside
  agent callers are refused. Each prior has subject, per-mille, label and source;
  each preference has a, b, choice and basis. Ranking validates the full list
  before creating a pair, canonicalizes both pair orientations, then calls C1
  `replace-agent-set` once with `within` equal to the ranking, and kinds
  `ranking.prefer` and `ranking.prior` whenever C1 grants prior writes, even
  when the frame does not currently take stated priors. This retracts the
  caller's held priors on a complete set. Without that grant, a set without
  priors proceeds with `ranking.prefer` only; a set with priors is refused.
  Incoming priors are refused when the frame does not take stated priors.
  The combined list has C1's 1024-entry limit. It probes C1 write authority
  before a new pair is created. If C1 subsequently refuses the atomic set, an
  empty pair subject can remain, as with `prefer-as`; no statement changes.
  The result has stated, retracted and unchanged counts. C1 emits one changed
  event for a changed set and none for an equal one; ranking relies on its
  checked changed handler to emit one `order-changed`, and sends none directly.
  A concurrent other write remains in C1's changed-space stream and is not
  suppressed. The caller runs one pass at a time; there is no freshness token.
- `agent-set(ranking)` reads the calling mod's current agent preference and
  prior rows on that ranking's included entries, returning entry ids, canonical pair
  choices and prior value, label and the caller's own source text. The stored
  value and provenance keep the same `named-mod: source` bytes as `prior-as`;
  read-back strips exactly one such prefix, so caller text beginning with its
  own name survives. It also shows held priors when the frame no longer takes
  stated priors, if C1 grants the read. Statements on removed entries are
  omitted from read-back and retracted by the next set that leaves them out.
  It checks ranking's installed
  identity and the host's calling mod identity
  before C1 reads, and never returns another voice.
- `choose-prior(ranking, prior)` (the page or the opener: none, tiers, stated) and
  `chosen-prior(ranking)`; `standings(ranking, lens, k)` returns per entry
  the fused score, its tier label, strength, prior with label and source,
  comparisons, split, certainty within k, the fused interval and each
  voice's own place and tier (F-ORD-2). `order` and `top` rank by the
  fused score (`row.score-milli`).
- `pinned(ranking)` returns included entry subjects with a current person's
  pin. This additive call leaves the existing `standing` record and older
  compiled consumers unchanged. The page derives the same mark from grouped
  entry inspections: any person's pin shows the mark, while Pin and Unpin
  follow only the current person's statement.
- `agent-voices(ranking)` is available only to a caller who may govern the
  ranking and returns distinct current `agent:local/ranking/for:<mod>` voices
  on this ranking's attitude subjects, including muted ones. The frame
  editor also offers matching voices retained in `judge-voices` or
  `muted-voices` after their last statement is retracted. Optional tier, prior and
  pin kinds without a read grant are skipped; a preference voice remains visible.
  In a mixed `lens.voices` list, `people`, `agents` or `both` matches every
  voice; use `self` plus an exact agent voice to select only those two.
- `order(ranking, lens)`, `top(ranking, lens, k)`,
  `own(ranking, author, lens)`, `next-pairs(ranking, lens, taker, count)`.
- `next-pairs-excluding(ranking, lens, taker, count, exclude)` applies the
  section 5 exclusion rule; `count` is capped at 100 on both calls.
- `entry-inspections(ranking, lens)` groups the ranking-wide checked inspection
  by included entry subject; each entry appears even when it has no rows.
- `inspect(ranking, target, lens)` returns current attitudes and pending
  drafts with author, voice, basis, state and the unchanged `prov.source` in
  `source`. It does not depend on attribution lookup. A pending draft passes the lens
  without the judge gate: it is in ranking's voice until the participant confirms it. Inspection reads
  C1 `current` and `drafts`, not C1 `history`. The page can retract its own
  current statements directly and retains Attitudes links for history.
  A mod requesting `next-pairs` with taker `self` or `inspect` with target
  `self` gets `self_read_unavailable`; the page and the person's agent toolset
  can use those two personal views.
- `attributions(ranking, ids)` returns C1's `id`, `stated-by`, and optional
  `named-mod` as data for at most 1024 ids that the current
  `inspect(ranking, ranking, <empty lens>)` or `pending-drafts(ranking)` read
  returns. Other ids get no row and no error. It reads this visible set once
  per call, then passes any C1 attribution refusal by name.
  The page requests chunks of at most 1024 and phrases the label itself,
  including both identities while keeping the cited source. Failed chunks
  leave inspection rows visible with their source.
  An empty id list returns immediately without an inspection or C1 read.
- `pending-drafts(ranking)` returns every pending pair, tier, prior and pin draft
  of the ranking that ranking can read (all are in ranking's voice; C1
  cannot tell which C3 caller made one, but the provenance source names a
  mod or agent caller). The page links to Attitudes for confirmation.
- `open-attitudes()` opens the Attitudes page through the host manager's
  `open-page` call, for draft confirmation, role enablement, retraction and
  owner-managed cassette replay. This adds the host `manage` grant.
- `demo-pair(space)` returns the caller's unfinished seed pair id for the Attitudes owner replay path. `run-demo(space)` constructs the fifteen-film seed and its pair without attitudes, replays the shipped `equal` cassette through C1 `api.replay` as ranking, then publishes frame and memberships. Every C3 caller may invoke it; that caller is its opener. The call resumes a partial seed for the same opener and returns an already completed seed unchanged. A live attitude in the space makes C1 refuse replay before publication.
- Ranking reads `caller.self-identity` at each public entry and uses that executing-mod identity for owned C1 kinds, role declarations, voices and identity-bearing sources. A failed read refuses before C1 access. A successful answer is cached for the component instance; `caller.identity` still names the immediate caller for attribution and governance. The private index and declaration marker keep their keys but hold the installed kinds; a local install retains its prior bytes.
- The page passes an empty source for its direct prior, and ranking supplies `ranking page` locally or `<installed identity> page` under a publisher. A source explicitly supplied by a caller remains that caller's text.
- `role-voice(ranking, role, profile)` returns the canonical voice only when the role and profile are enabled by that ranking's frame; otherwise it returns `role_not_in_frame`. The page uses this read for role labels and obtains its kind owner from ranking's returned subject id. Its cassette download binds only the template's `identity` and `subject.kind` to that owner; its answer and other fields stay unchanged.
- `role-turn(ranking, role, profile, lens, pair)` awaits one C1-async
  `role-turn-detailed`. C1's `role-turn` keeps its three-case
  `role-failure`; the detailed call returns the five-case
  `role-failure-detailed`. A supplied pair id must belong to this ranking;
  no second `next-pairs` call is made. With `pair: none`, ranking chooses one blind pair.
  The role must belong to the frame. The result is the stated attitude id or
  ranking's WIT `role-failure`: C1's `refused`, `unavailable`, `failed`,
  `claim-held`, or `session-limit` unchanged, or ranking's `role-not-in-frame` and `no-pair` refusals before C1.
  An unknown or foreign pair is `no-pair` when C1 permits the read (see the
  other-publisher refusal in section 10 item 2); an unknown ranking or internal
  ranking error is `failed`. Parallel turns should name their pair explicitly.
  A `claim-held` result takes no second claim and is distinct from `failed`;
  `session-limit` reports the participant's live-session cap and is distinct
  from `unavailable`. A retry while another live turn holds the pair's claim
  returns `claim-held` until that turn ends or its 60 s TTL lapses. A dropped
  imported call's turn is dead at once and no longer blocks a retry
  (attitudes section 5). Closing the page's HTTP `/call` connection does not
  cancel the host's running call; a consumer drops its pending import to cancel.
  The page tells the participant that the pair is already
  being compared or that too many agent turns are active, respectively, and
  suggests retrying later; the other failure messages keep their meanings.
  Ranking's `role-failure` has seven cases at `mods:ranking/api@0.2.1`; a
  compiled 0.2.0 caller of `role-turn` still links against this WIT.
- Event `order-changed(ranking)` is re-emitted when C1 changes the set of attitudes on the
  ranking's subjects (a mark over their seqs as a set: C1's `current` promises no order).
  C1's `changed` carries no space or subject. Ranking calls C1-SP
  `changed-spaces` with its last durable marker and reads only returned spaces
  that have known rankings. A missing or malformed marker or `reread-all`
  walks all currently readable known spaces; a failed C1-SP read takes the
  legacy checked full walk. It advances the marker only after
  processing succeeds, so a failed read cannot lose a later notification.
  The index is read after the C1-SP call; if it changes during the walk,
  the handler leaves the marker in place for the next event. A required-kind
  `not_granted` or `not_declared` means that space is unreadable, so its
  omission is complete for this marker. Persistent C1 storage failures keep
  the marker old and make later events recheck affected spaces.
  A corrupt or unavailable ranking index aborts the event before the marker
  can advance. A refusal for an unapproved optional tier or stated-prior kind
  leaves it empty as before; a storage failure for one holds the marker for a
  retry.
  C1-SP reports only spaces the caller may read; a scoped handler must not
  read, store, or emit on any other space. Ranking stores emitted marks under
  separate `ranking-seen:<id>` keys with bounded conflict retries; the handler
  never saves a `ranking-index` snapshot after an awaited read. `open-ranking`
  seeds that separate key with the frame's observed mark, suppressing the
  queued duplicate changed event. The pure post-await index test checks the
  selection plan, while the actual read order rests on code review and the
  served-host changed-space race regression.

The same interface serves the ranking page and other mods through watane's
mod-to-mod calls, and to outside agents as an MCP toolset. The direct calls
reject an MCP agent caller; an agent can use the legacy draft calls.
`role-turn` returns `result<string, role-failure>`; the other calls retain
their results and receive the immediate host caller identity.

### MCP toolset

The watane host serves a participant-consented toolset at `/mcp/<toolset>`.
A toolset entry `ranking:api` exposes each exported `api` function as
`ranking_api_<function>` (for example `ranking_api_next-pairs`). The tools
are `list`, `open-ranking`, `set-frame`, `archive`, `entries`, `add`,
`create-entry`, `remove`, `prefer`, `tier`, `prior`, `pin`, `prefer-as`, `tier-as`,
`prior-as`, `pin-as`, `retract-as`, `order`, `top`, `own`,
`next-pairs`, `inspect`, `attributions`, `pending-drafts`, `choose-prior`, `chosen-prior`,
`standings`, `order-version`, `view-version`, `run-demo`, `demo-pair`, `role-turn`,
and `open-attitudes`. The host exposes the whole WIT
interface when consent names `ranking:api`; the direct calls refuse an MCP
agent caller. `run-demo`, `demo-pair`,
`role-turn`, and `open-attitudes` are operational or page actions outside
the draft comparison journey. `changes`
`order-changed` is an event and has no MCP tool. C1 and Attitudes owner
calls are separate interfaces and not part of ranking's toolset.

The host authenticates the MCP token and calls ranking as
`Caller::Agent(<handle>)`. Ranking sees `caller.who()` as `agent:<handle>`
and `caller.identity()` as that agent's host identity. It stores the identity
as opener for `open-ranking`; that same identity may govern that ranking.
A later token for another identity cannot govern it. A draft's provenance
source names the caller, while C1 sees ranking as the immediate capability
and stamps its mod voice. An MCP `prefer`, `tier`, or `prior` therefore uses
`mode: "draft"`; `mode: "state"` returns `external_voice_unavailable` before
writing. A declined pair is simply left unanswered. The participant reviews
and confirms pending drafts on Attitudes, creating `self` attitudes. A named
mod caller may instead use a direct `-as` call under ranking's C1 grant.

WIT records map to JSON objects with kebab-case field names; lists map to
arrays, `option<T>` to a value or `null`, `u32` and `u64` to nonnegative
JSON integers, and `list<u8>` to byte arrays. Calls use JSON-RPC `tools/call`
with `params.name` and `params.arguments` named after WIT parameters. The
host unwraps WIT `result`: `ok` becomes the MCP text content (JSON for
structured values), while `err` becomes text with `isError: true`. A top-level
`string` result is raw text (without JSON quotes); a top-level `_` or `none`
result is empty text.
The host's `tools/list` supplies input schemas. A client must use the
`ranking_api_` tool names and pass explicit `lens`, `basis` and `mode`
values; no agent voice is accepted as an argument.

MCP has no subscription to `order-changed`. After reading `order`, `top` or
`standings`, an agent polls `order-version(ranking)`: a deterministic mark
of the ranking's current attitude sequence numbers, including frame,
membership, preferences, and the current tiers or stated priors of the
chosen prior kind. The mark is stable on
repeat reads and changes after confirmation or retraction. On a changed
mark, the agent rereads the order; the mark is a change indicator, not an
ordered counter or a substitute for the order itself. Compare the exact
returned text for equality only: a `u64` mark can exceed a JSON number
client's exact integer range.
`view-version(ranking)` is a separate page mark returned as exact text with
unreadable ranking kinds; its whole-page part covers this ranking's statements
and the other rankings' sidebar frames and counts, while its selected-board part
excludes sibling frames and entries. It does not change `order-version` for C3 callers.

### C3 records and roles

`wit/world.wit` fixes Cr-async records and signatures. All calls return `result` values.
Triage's role-turn contract tests run through ranking's real interface with
attitudes' C1-async scripted agent path.
The six C-pf-rank people-first contract cases live in `tests/role_e2e.py` and
run against the real C1 provider: two-item reorder, pin with a new entry,
pins among themselves, arrival order, disagreement review row and retraction.
`watane-dev test` uses fixed per-call C1 fakes and cannot confirm drafts between
steps; `tests/people_first.json` checks the callable pin boundary there.
The importer fixture keeps an earlier copy of the WIT, without `choose-prior`,
`chosen-prior`, `standings`, `standing` and `author-place` (pinned by
`scripts/check-copies.py`), so the gate proves an older caller still links. `frame.top-k` defaults to five when zero. `lens.basis` is `opinions`,
`assessments` or `both`, and takes the singular `opinion` and `assessment` that `prefer` takes;
an empty `lens.voices` includes all unmuted voices. A named person author matches
only a person statement; an agent statement matches its exact voice, never its
`author: self` attribution. `voice-weight.milli` defaults to 1000. A pair's refs are `[ranking, a, b]`
with `a < b` by subject id. The pair title and body contain the blind ask:
the criterion and both entries, with title and body, and no fit or score.

Attitudes owns sessions: ranking declares `comparer` and `judge` roles through
`declare-role`, and calls one awaited `role-turn` for an enabled role.
Attitudes writes in `agent:<ranking identity>/<role>/<profile>`; ranking
never starts sessions. The participant enables roles through the attitudes
page's `enable-role`. A person's page preference is a direct self statement.
`inspect` reads C1 `current` and `drafts`, including pending
drafts. A declined item writes nothing. Ranking inspection reads only `current` and `drafts`, not C1
`history`.
The ranking page offers direct retraction and links there for history. The end-to-end role check runs
against attitudes and verifies the blind ask, two
comparers, judge, and a decline that writes no preference.

With the `tiers` or `stated` prior, `entry-inspections` joins each entry's
statements to its item subject without one page call per item.

Legacy calls supply a `mode` (`state` or `draft`); direct calls supply a
`voice` (`self` or `agent`). Ranking passes the host caller identity to C1's
`state-as` and `retract-as`. A role result uses the role voice set by attitudes.

## 7. What ranking needs, and what is proven

Realises: – (what ranking relies on from attitudes, the agent layer and watane)

| # | From | Need | How ranking uses it |
|---|---|---|---|
| N1 | attitudes | `current`, `state`, `draft`, `basis`, lenses, claims, the UI kit | C1 calls; the role flow is checked end to end |
| N2 | agent layer | tool-less sessions for the comparer and the judge | through attitudes' `role-turn` |
| N3 | watane | a mod's interface as an MCP toolset for outside agents | `/mcp/<toolset>` (section 6, MCP toolset) |

Proven in ComputeNet: `PairwiseFit`, `Tiering`'s fusion, the `/triage`
worklist. New: pooled lens weights, the basis lens, stated priors, top-k
confidence, pair priority.

## 8. Decisions

Realises: F-ORD-5, F-WRK-3

| Rule in force | Reason | Cost to undo |
|---|---|---|
| Q1 Blend weight: s/(1+s) replaces tiering's mean ±1 in the 0.7/0.3 blend, the same for stated priors and tiers. | The fit is the preference signal; the weight is revisable. | Low: a weight (`fuse.rs`). |
| Q2 Group fit: pooled weighted preferences handle partial coverage. | Authors compare different pairs. | Medium: a new `ranking.fit` version. |
| Q3 Confidence: the deterministic 2σ Fisher rule. | Every home computes the same certainty. | Medium: a new `ranking.topk` version. |
| Q4 Worklist hint: offer close pairs; the taker's page hides strengths, places and other preferences. | A taker answers without bias from the room. | Low: the worklist order. |

For V7 and F-API-1, the served-preview target is below 2 s per add and
60 s for a 30-item import. On ranking plus Attitudes, a triage-sized probe
(two boards, a 30-item import and 10 own entries per other space) measured
0.95 s fresh, 12.20 s after 4 spaces, 26.96 s after 8, and 54.52 s after 16;
its slowest add at 16 was 1.53 s. Import cost grows about 3.3 s per stored
space: it stays within those targets through about 16 such spaces and is
projected to pass 60 s at about 18. R1.1 accepts this stack-level limit until
the full ST14 demo holds. C1-SP scopes ranking's `changed` reads to changed
readable spaces; the P29 triage demo will decide whether the measured
stack-level slope can be retired.

The full stack's triage import cost grows with the number of spaces: user-sim
measured a 30-item import at 11.7 s fresh and 168 s after 16 other spaces
(about 10 s more per space). Ranking's older handler and the pinned version
were similarly 167 s and 163 s built-up. Attitudes' write cost and the
`changed` handlers of rating, deliberation and ranking account for this
stack-level limit. The kept `tests/regress_S571_import_slope.py` probe
checks a 5 s/space plus 3 s interval ceiling and checks for hidden index conflicts.
This decision implements collective-stack P32 (ST14, C1-SP):
https://github.com/civic-tech-pioneer/watane-mods/blob/main/initiatives/collective-stack.md.
C1-SP now supplies a checked changed-space read to subscribers. Rating and
deliberation must also use it before the full stack's slope can be retired.

## 9. Known limits

Realises: – (limits of what sections 2 to 6 realise)

- Ranking holds the host Manage grant solely to open the Attitudes page.
  A compromised ranking would inherit wider manager powers; C3 does not
  expose those operations, but the host grant itself is broader than this
  page action.
- FUNCTIONAL F-API-1 and F-PRF-3 promise retraction through ranking, and
  F-APP-K4 promises history and retracted preferences in inspection. C1's
  `history` holds both; ranking does not read it in `inspect`. The page directs retraction to Attitudes.

- C1 `get(id)` has no subject enumeration call. Ranking keeps a private id
  index for its ranking, entry and pair subjects, and reads all judgements
  through `current` and `drafts`. Subject deletion outside ranking would
  leave a stale index entry; the current C1 has no delete subject call.
- `ranking-index` updates on writes are read, modified and written across awaited calls.
  Concurrent writers can return a `conflict` error. Worklist reads cache new
  pair ids under separate keys and do not save the index; a preference indexes
  a pair once, while a role turn uses bounded conflict retries before awaiting C1.
  The changed-event handler reads this index to find ranking ids and their
  subjects but saves observed marks under separate keys.
  The page waits for its active event refresh before the demo or a manual role
  turn. Other callers can still overlap and an index writer can still return a
  conflict. Index coordination
  resolves this remaining writer risk.
- Three conflicting commits in a row on one `ranking-seen:<id>` key make the
  `changed` handler return `Conflict`, which Attitudes drops. The next
  `changed` recomputes the mark; no order input is lost.
- One item write can emit `order-changed` once from the call and up to three
  more times from the changed handler. The handler emits before committing
  `ranking-seen`; each conflicting retry can emit again. These duplicate
  notifications are bounded and harmless; a later event coalesces them by
  the observed mark.
- The role end-to-end fixture uses attitudes main's session cleanup behavior;
  it no longer exercises the live C5 cap end to end. C5 refusal mapping remains
  covered by the focused Rust tests.
- A pair-cache retry that conflicts can leave an orphan pair subject in Attitudes;
  a later retry can create another subject for the same pair. A failed add can
  likewise leave an orphan item subject.
- On first use in a space, ranking's C1 grants and role enablement still require the
  Attitudes page. `run-demo` shows `not_granted` and `role_disabled` as readable
  guidance with that page's path. Once enabled in a space with no live attitude,
  ranking's page replays its recorded cassette directly; a space with live
  attitudes uses the owner-marked demo-space replay path in Attitudes.
- A refused `run-demo` may leave a hidden subject-only seed (ranking, entries and pair);
  `list` omits it until its frame is published, and the same opener's retry resumes it.
  These subjects hold no attitude until replay. If C1 replay succeeds but saving the
  local `replayed` flag fails, retry can record the answer twice.
- If a partial demo's pair index contains another pair before its seed pair,
  `demo-pair` may return that pair; retrying the seed is needed (R1.2).
- The shipped cassette contains one comparer answer for one pair; it does
  not demonstrate two comparers making the top five sure.
- The ranking list does not show each ranking's top three (F-APP-K1).
- The legacy `prefer`, `tier`, `prior`, and `pin` calls still submit drafts.
  Pending drafts share ranking's voice, so the `self` worklist cannot
  distinguish Fay's draft from one an importer submitted; only the
  provenance source (`ranking` or the importer's identity) tells them apart.
- Direct tiers and stated priors use the caller's `self` or `agent` voice and
  count as soon as C1 grants state authority. The direct calls use C1's
  attribution records to show the named mod behind a person's statement.
- C1's `confirm` replaces a draft's provenance source with
  `agent-assisted:<draft id>`, so a confirmed prior's `prov` no longer names
  the mod or the source it read. Ranking therefore writes the source into
  the prior's value too (the page's source, or `<caller identity>: <source>`)
  and shows that; the participant reads it there while confirming. Ranking
  still reads nothing else of the value's origin.
- A failed page refresh outside a person's action can still leave stale rows
  until the next event or click; the page reports that failure.
- A comparer may decline by leaving its role item unanswered. C1 records no
  declined attitude, so inspection can show pending drafts but cannot show a
  historical decline; the worklist will offer the pair again after the claim
  expires. This is part of the inspection gap above.
- `inspection` carries a subject id, not its title, and the page can name
  only the pairs and entries it has seen (pairs from `next-pairs`, drafts it
  made); other rows in Pending drafts and Inspection show a short id
  (`pair 12`). Titles for every row need a title on `inspection`, an
  interface change.
  The answered-pairs list from earlier sessions also shows a short id for pairs
  this page has not seen since it loaded.

## 10. Security boundaries

Realises: F-WRK-3, F-AGT-1, F-AGT-4, F-AGT-6, F-AGT-7, F-AGT-8, F-ORD-4

The section `factory/config.toml` `boundaries` names. It restates what the code already does and
must keep doing; it adds no promise beyond sections 5 and 6.

1. **Read authority.** Everything ranking returns, shows or emits (order, top-k, own order,
   `next-pairs`, inspection, `order-changed`) is computed from attitudes that C1's checked reads
   (`current`) return to the caller. The `changed` handler reads only the spaces C1-SP
   `changed-spaces` returns that hold a known ranking, or, on `reread-all` or a failed
   C1-SP read, only the spaces ranking already knows; a space whose required kinds are not fully
   granted is `Unreadable` and is skipped, never named, indexed or counted, and a partial
   grant never yields a partial order. The marker advances only after a complete pass. A taker
   sees a pair only (F-WRK-3): no strength, score, place or another author's preference. Files:
   `logic/src/lib.rs` (`api` module reads, `changed`, `selected_spaces`, `plan_changed`,
   `SpaceRead`, `next_pairs`, `inspect`, `authorize_self_read`). `next-pairs`
   with `taker: "self"` and `inspect` with `target: "self"` check the host's
   `caller::who()` before any C1 read. This protects the person's self review
   queue and self inspection listing for the page and the person's agent
   toolset. A mod caller receives `self_read_unavailable` on those two requests;
   it can still request its own worklist and the attitudes behind an entry or
   pair under F-API-1. The checks are `s617_1_ac1_mod_cannot_claim_personal_self_reads`
   in the Rust unit tests and the `self-read-refused` consumer probe in
   `tests/role_e2e.py`.
   `attributions` gives an id's mod identities only when that id is in the
   current empty-lens ranking inspection or pending drafts. It reads that set
   once per call; a historical, retracted, muted or foreign id gets no row
   and no error. This bounds attribution to statements C3 can already inspect.
   Accepted RA2.1: `list(space)` exposes each frame's `muted-voices` and
   `judge-voices` to any C3 caller, including voices retained after retraction.
   Known limit (S617 R1.1): a C3 caller can still read the person's `self`
   rows through `inspect` of a ranking, entry or pair, `own(ranking, "self",
   lens)`, `standings` and `pending-drafts`, as F-API-1 allows. The two
   guarded request values do not hide those rows from these other calls.
   Known limit: ladder inspection may show other authors' choices, as short ids, on pairs queued for the person beyond those the page fetched.
   A failed grouped entry inspection keeps the prior item rows and reports the refresh failure.
   Accepted S605 r4 risk: when a per-review inspect fails, its question uses
   neutral "between" wording without a retract link or a details-load notice;
   the question remains visible and discloses no statement detail.
2. **Agent role turns.** A comparer or judge compares only through one awaited C1
   `role-turn-detailed` (C5 session), for a role and profile that the ranking's frame enables
   (`role-not-in-frame` before C1 otherwise), on a pair that belongs to that ranking
   (`no-pair` otherwise), with the blind ask of F-AGT-1. Accepted S650 R1.1:
   another publisher's pair can be refused by C1's `api::get` as `not_declared`,
   which maps to `failed` before pair membership can be checked; it reveals or writes nothing.
   C1's `refused`, `unavailable`,
   `failed`, `claim-held` and `session-limit` are passed on unchanged. Comparisons an outside
   agent proposes through the legacy calls are drafts the participant confirms (F-AGT-6). Files: `logic/src/lib.rs`
   (`role_turn`, `known_pair`, `frame_for`, the `api::role_turn_detailed` wrapper).

`logic/src/attitudes_agg/`, `fit.rs` and `fuse.rs` compute over the attitudes they are handed and
read nothing themselves, so they are not boundaries.

**Not protected:** after the participant grants ranking C1 self-state authority,
any named mod granted ranking's C3 interface can call `prefer-as`, `tier-as`,
`prior-as`, or `pin-as` with `voice: self`. Ranking verifies the host caller
identity for attribution, not that the person acted at that moment. C1 makes
the consent decision and records that mod as the source. Agent voice uses the
same immediate mod identity; ranking does not accept a caller-supplied mod name.
**Not protected (R1.1):** `prefer-as` checks state authority before creating
a pair, but consent can be withdrawn after that check. C1 can also refuse the
final write for another reason. That may leave a pair subject with no statement.
The same known limit applies to `replace-agent-set`: its preflight precedes
pair creation, while C1's final atomic write can still refuse. The host-supplied
caller identity and C1's agent grant protect the set write; `agent-set` filters
checked C1 reads to that exact agent voice and this ranking's subjects. Files:
`logic/src/lib.rs` (`set_caller`, `replace_agent_set`, `agent_set`).
**Accepted S647 R1.1:** C1 may store a changed set while ranking's checked
echo handler fails or exhausts its budget before emitting `order-changed`.
After a pass, the caller compares `order-version` with its earlier value and
refreshes when it changed, even if it saw no event.
**Accepted S647 R1.3:** Membership can change between ranking's set snapshot
and C1's atomic replacement; C1's final result governs, and a later read-back
uses the then-current included entries.
**Accepted S643 R1.2:** A write-only grant can store a choice that the page cannot read back until read access returns.
**Accepted S643 R1.3:** A changed grant on an empty optional-kind board is visible in `view-version` even when no attitude row changes.
**Accepted S643 R1.4:** A prior-grant probe and its later write can race a consent change; C1's write result remains authoritative.
**Accepted S643 R2.1:** An MCP caller can learn that an unchosen tier, prior or draft changed from `view-version`; importing mods already receive change signals, and the mark reveals no statement content.
**Accepted S643 R2.2:** `unreadable-kinds` reveals whether tier, prior or pin read access is missing even for a kind not chosen by the ranking.
**Accepted S643 R2.3:** A caller polling `view-version` on an unfinished demo ranking can observe a timing signal before its frame is published.

## Not designed yet

- A space-wide split queue (section 5): not designed yet; the slice that needs it designs it.
