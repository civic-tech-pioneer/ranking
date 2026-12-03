//! Order-independent Bradley–Terry fit, owned by design/TECHNICAL.md section 3.
use std::collections::BTreeMap;

#[derive(Clone, Debug)]
pub struct Vote {
    pub a: String,
    pub b: String,
    pub choice: String,
    pub weight: f64,
}

/// Strengths for compared entries. The fitted geometric mean is one.
pub fn fit(votes: &[Vote]) -> BTreeMap<String, f64> {
    let mut ids = Vec::new();
    for vote in votes {
        ids.push(vote.a.clone());
        ids.push(vote.b.clone());
    }
    ids.sort();
    ids.dedup();
    let n = ids.len();
    if n == 0 {
        return BTreeMap::new();
    }
    let mut strengths = vec![1.0_f64; n];
    let mut wins = vec![0.0; n];
    let mut games = vec![vec![0.0; n]; n];
    let mut ordered = votes.to_vec();
    ordered.sort_by(|a, b| {
        a.a.cmp(&b.a)
            .then(a.b.cmp(&b.b))
            .then(a.choice.cmp(&b.choice))
            .then(a.weight.total_cmp(&b.weight))
    });
    for vote in &ordered {
        if vote.a == vote.b || vote.weight <= 0.0 {
            continue;
        }
        let Ok(a) = ids.binary_search(&vote.a) else {
            continue;
        };
        let Ok(b) = ids.binary_search(&vote.b) else {
            continue;
        };
        games[a][b] += vote.weight;
        games[b][a] += vote.weight;
        match vote.choice.as_str() {
            "a" => wins[a] += vote.weight,
            "b" => wins[b] += vote.weight,
            "equal" => {
                wins[a] += vote.weight / 2.0;
                wins[b] += vote.weight / 2.0;
            }
            _ => {}
        }
    }
    for _ in 0..1000 {
        let mut next = strengths.clone();
        for i in 0..n {
            let denom = 1.0 / (strengths[i] + 1.0)
                + (0..n)
                    .filter(|&j| j != i && games[i][j] > 0.0)
                    .map(|j| games[i][j] / (strengths[i] + strengths[j]))
                    .sum::<f64>();
            next[i] = ((wins[i] + 0.5) / denom).max(1e-12);
        }
        let relative = next
            .iter()
            .zip(&strengths)
            .map(|(new, old)| (new / old - 1.0).abs())
            .fold(0.0, f64::max);
        strengths = next;
        if relative < 1e-9 {
            break;
        }
    }
    let geometric = (strengths.iter().map(|s| s.ln()).sum::<f64>() / n as f64).exp();
    for strength in &mut strengths {
        *strength /= geometric;
    }
    ids.into_iter().zip(strengths).collect()
}

pub fn own_score(strength: f64) -> u32 {
    ((1.0 + 8.0 * strength / (1.0 + strength)) * 1000.0).round() as u32
}

pub fn interval(
    strength: f64,
    strengths: &BTreeMap<String, f64>,
    votes: &[Vote],
    id: &str,
) -> (f64, f64) {
    let information = votes
        .iter()
        .filter(|v| v.a == id || v.b == id)
        .map(|v| {
            let opponent = if v.a == id { &v.b } else { &v.a };
            let other = strengths.get(opponent).copied().unwrap_or(1.0);
            let p = strength / (strength + other);
            v.weight * p * (1.0 - p)
        })
        .sum::<f64>();
    let q = strength / (1.0 + strength);
    let sigma = 1.0 / (information + q * (1.0 - q)).sqrt();
    let low = (strength.ln() - 2.0 * sigma).exp();
    let high = (strength.ln() + 2.0 * sigma).exp();
    (low / (1.0 + low), high / (1.0 + high))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn vote(a: &str, b: &str, choice: &str) -> Vote {
        Vote {
            a: a.into(),
            b: b.into(),
            choice: choice.into(),
            weight: 1.0,
        }
    }
    #[test]
    fn ac2_interval_golden_chain() {
        let votes = [
            vote("a", "b", "a"),
            vote("b", "c", "a"),
            vote("a", "c", "a"),
        ];
        let s = fit(&votes);
        let per_mille = |id: &str| {
            let (l, h) = interval(s[id], &s, &votes, id);
            ((l * 1000.0).round() as u32, (h * 1000.0).round() as u32)
        };
        assert_eq!(per_mille("a"), (135, 988));
        assert_eq!(per_mille("b"), (69, 931));
        assert_eq!(per_mille("c"), (12, 865));
    }
    #[test]
    fn ac2_weighted_interval_golden() {
        let votes = [
            Vote {
                weight: 2.0,
                ..vote("a", "b", "a")
            },
            vote("b", "c", "a"),
            vote("a", "c", "a"),
        ];
        let s = fit(&votes);
        assert_eq!((s["a"] * 1000.0).round() as u32, 4858);
        let (l, h) = interval(s["a"], &s, &votes, "a");
        assert_eq!(
            ((l * 1000.0).round() as u32, (h * 1000.0).round() as u32),
            (189, 990)
        );
    }
    #[test]
    fn ac1_fit_is_order_independent() {
        // F-PRF-5: this test checks the named behavior in its assertions below.
        let input = vec![
            vote("a", "b", "a"),
            vote("b", "c", "a"),
            vote("a", "c", "a"),
        ];
        let mut reverse = input.clone();
        reverse.reverse();
        assert_eq!(fit(&input), fit(&reverse));
        let weighted = vec![
            Vote {
                weight: 0.333,
                ..vote("a", "b", "a")
            },
            Vote {
                weight: 0.777,
                ..vote("a", "b", "b")
            },
            Vote {
                weight: 0.555,
                ..vote("b", "c", "a")
            },
        ];
        let mut reversed = weighted.clone();
        reversed.reverse();
        assert_eq!(fit(&weighted), fit(&reversed));
        assert!(fit(&input)["a"] > fit(&input)["b"]);
        assert!(fit(&input)["b"] > fit(&input)["c"]);
    }
    #[test]
    fn ac2_pairwise_fit_golden_chain() {
        // Independent cold-fit values for a>b, b>c, a>c from TECHNICAL 3.
        let strengths = fit(&[
            vote("a", "b", "a"),
            vote("b", "c", "a"),
            vote("a", "c", "a"),
        ]);
        assert_eq!((strengths["a"] * 1000.0).round() as u32, 3649);
        assert_eq!((strengths["b"] * 1000.0).round() as u32, 1000);
        assert_eq!((strengths["c"] * 1000.0).round() as u32, 274);
        assert_eq!(own_score(strengths["a"]), 7279);
        assert_eq!(own_score(strengths["c"]), 2721);
    }
    #[test]
    fn ac3_opponent_strength_changes_information() {
        let votes = vec![vote("a", "b", "a")];
        let equal = BTreeMap::from([("a".into(), 1.0), ("b".into(), 1.0)]);
        let distant = BTreeMap::from([("a".into(), 1.0), ("b".into(), 0.001)]);
        let close = interval(1.0, &equal, &votes, "a");
        let far = interval(1.0, &distant, &votes, "a");
        assert!(close.1 - close.0 < far.1 - far.0);
    }
    #[test]
    fn ac5_two_comparers_make_top_five_sure() {
        // F-ORD-5: this test checks the named behavior in its assertions below.
        let ids: Vec<_> = (0..15).map(|i| format!("film-{i:02}")).collect();
        let mut votes = Vec::new();
        for i in 0..15 {
            for j in i + 1..15 {
                let choice = if i < 5 && j >= 5 { "a" } else { "equal" };
                votes.push(vote(&ids[i], &ids[j], choice));
                votes.push(vote(&ids[i], &ids[j], choice));
            }
        }
        let strengths = fit(&votes);
        let outside_high = ids
            .iter()
            .skip(5)
            .map(|id| interval(strengths[id], &strengths, &votes, id).1)
            .fold(0.0, f64::max);
        for id in ids.iter().take(5) {
            assert!(
                interval(strengths[id], &strengths, &votes, id).0 > outside_high,
                "{id}"
            );
        }
    }
    #[test]
    fn ac2_equal_pair_is_symmetric() {
        let result = fit(&[vote("a", "b", "equal")]);
        assert!((result["a"] - 1.0).abs() < 1e-9);
        assert!((result["b"] - 1.0).abs() < 1e-9);
        assert_eq!(own_score(1.0), 5000);
    }
}
