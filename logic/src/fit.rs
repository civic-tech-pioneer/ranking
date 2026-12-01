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
    for vote in votes {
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

pub fn interval(strength: f64, votes: &[Vote], id: &str) -> (f64, f64) {
    let information = votes
        .iter()
        .filter(|v| v.a == id || v.b == id)
        .map(|v| {
            let p = strength / (1.0 + strength);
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
    fn ac1_fit_is_order_independent() {
        let input = vec![
            vote("a", "b", "a"),
            vote("b", "c", "a"),
            vote("a", "c", "a"),
        ];
        let mut reverse = input.clone();
        reverse.reverse();
        assert_eq!(fit(&input), fit(&reverse));
        assert!(fit(&input)["a"] > fit(&input)["b"]);
        assert!(fit(&input)["b"] > fit(&input)["c"]);
    }
    #[test]
    fn ac2_equal_pair_is_symmetric() {
        let result = fit(&[vote("a", "b", "equal")]);
        assert!((result["a"] - 1.0).abs() < 1e-9);
        assert!((result["b"] - 1.0).abs() < 1e-9);
        assert_eq!(own_score(1.0), 5000);
    }
}
