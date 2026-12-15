# Ranking: notes

Records moved out of the contracts: plan facts and history. Never cited as a rule.

## Plan facts (moved from the contracts, 2026-12-14)

- Attitudes now releases a dropped role turn's claim at once (its TECHNICAL section 5): add the `turn-dropped` consumer probe to the contract tests and check that `api.claims == []` after the drop.
- Revisit `ranking-index` coordination when triage runs turns in parallel (TECHNICAL 9).
- A title on `inspection`, so every row names its pair or entry.

## Where the history went

Slice ids (S249, S271, S276, S280, S378), issue numbers, plan step names (P3, P4) and dates that stood in FUNCTIONAL and TECHNICAL were removed on 2026-12-14; `git log -p design/` holds them. The rulings Q1 to Q4 became the Decisions table of section 8; the deputy ruled Q1 on 2026-12-02, and Q2 to Q4 were resolved while the first slice was built.
