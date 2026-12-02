# Plan

Kept by the deputy (`/deputy`). The factory's process: `.claude/factory/README.md`.

## In flight

## Sketched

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


## Done

## Deputy decisions

- 2026-12-01 (Deputy Paper, S249 sketch): design/TECHNICAL.md Q2 to Q4 ruled for S249, cheap to undo (an aggregate version, a page order): Q2 pooled weighted preferences (handles partial coverage; the ledger's "Bradley-Terry per author and pooled"); Q3 the 2σ Fisher rule (deterministic, cheap); Q4 accept the hint: F-WRK-2 already offers the close pairs to every taker and F-WRK-3 hides strengths and places. Q1 (blend weight) waits for P4.

## Human answers

## Waiting on the human

## Friction
- 2026-12-02 (Deputy Scissors): watch-all.sh takes `owner/repo`; called with bare repo names (as the handover listed them) every `gh` call fails, it counts that as no news, and it only ever prints `timer`: deliveries and verdicts sat up to 1 h unseen. Fix: the script refuses a repo argument without a `/`, or says so on a gh error.
- 2026-12-02 (Deputy Scissors): Codex reviews cannot run the user-sim: the Codex env `watane` has no cargo or watane-dev (S271 r1, r2 INCONCLUSIVE). Each Codex review then needs a Claude user-sim-only round. Fix: install the toolchain in the Codex env setup, or a reviewer rule that the user-sim always runs on Claude.

## Suite time
