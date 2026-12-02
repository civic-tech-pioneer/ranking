//! Prior, fusion and the fused interval, owned by design/TECHNICAL.md section 4.

/// The prior's share of the blend; the strength takes the rest (TECHNICAL 8, Q1).
const PRIOR_WEIGHT: f64 = 0.7;

/// A tier letter's value, S = 6 down to F = 0.
pub fn tier_value(tier: &str) -> Option<u8> {
    match tier {
        "S" => Some(6),
        "A" => Some(5),
        "B" => Some(4),
        "C" => Some(3),
        "D" => Some(2),
        "E" => Some(1),
        "F" => Some(0),
        _ => None,
    }
}

/// The letter nearest a mean tier value in [0, 6].
pub fn tier_letter(value: f64) -> &'static str {
    ["F", "E", "D", "C", "B", "A", "S"][value.round().clamp(0.0, 6.0) as usize]
}

/// The tier label of a fused score in [0, 1] (`demo/tiering`'s cut-offs).
pub fn label(fused: f64) -> &'static str {
    match fused {
        f if f >= 0.85 => "S",
        f if f >= 0.70 => "A",
        f if f >= 0.55 => "B",
        f if f >= 0.40 => "C",
        f if f >= 0.25 => "D",
        f if f >= 0.10 => "E",
        _ => "F",
    }
}

/// The chance of beating an entry of strength one.
pub fn pref(strength: f64) -> f64 {
    strength / (1.0 + strength)
}

/// Fused score: the blend when both signals exist, one signal alone, none without either.
pub fn fused(prior: Option<f64>, pref: Option<f64>) -> Option<f64> {
    match (prior, pref) {
        (Some(p), Some(q)) => Some(PRIOR_WEIGHT * p + (1.0 - PRIOR_WEIGHT) * q),
        (Some(p), None) => Some(p),
        (None, Some(q)) => Some(q),
        (None, None) => None,
    }
}

/// The fused interval: the preference interval through the blend, widened to hold the point.
///
/// `pref_band` is the strength interval in preference terms; an entry without comparisons passes
/// the band of strength one with no games, so its prior still leaves room for comparisons to come.
pub fn band(prior: Option<f64>, pref_band: (f64, f64), point: f64) -> (f64, f64) {
    let (low, high) = match prior {
        Some(p) => (
            PRIOR_WEIGHT * p + (1.0 - PRIOR_WEIGHT) * pref_band.0,
            PRIOR_WEIGHT * p + (1.0 - PRIOR_WEIGHT) * pref_band.1,
        ),
        None => pref_band,
    };
    (low.min(point), high.max(point))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ac5_blend_and_single_signals() {
        assert_eq!(fused(None, None), None);
        assert_eq!(fused(Some(0.4), None), Some(0.4));
        assert_eq!(fused(None, Some(0.25)), Some(0.25));
        let both = fused(Some(1.0), Some(0.5)).unwrap_or_default();
        assert!((both - 0.85).abs() < 1e-12);
    }
    #[test]
    fn ac5_tier_labels_follow_cutoffs() {
        let labels: Vec<_> = [0.85, 0.849, 0.70, 0.55, 0.40, 0.25, 0.10, 0.099]
            .into_iter()
            .map(label)
            .collect();
        assert_eq!(labels, ["S", "A", "A", "B", "C", "D", "E", "F"]);
    }
    #[test]
    fn ac4_tier_letters_round_trip() {
        for letter in ["S", "A", "B", "C", "D", "E", "F"] {
            let value = tier_value(letter).map(f64::from).unwrap_or(-1.0);
            assert_eq!(tier_letter(value), letter);
        }
        assert_eq!(tier_value("G"), None);
        assert_eq!(tier_value("s"), None);
        assert_eq!(tier_letter(4.6), "A");
    }
    #[test]
    fn ac6_band_goes_through_the_blend_and_holds_the_point() {
        let (low, high) = band(Some(1.0), (0.2, 0.8), 0.85);
        assert!((low - 0.76).abs() < 1e-12 && (high - 0.94).abs() < 1e-12);
        assert_eq!(band(None, (0.2, 0.8), 0.5), (0.2, 0.8));
        // A prior alone is its own point; the band still leaves room for comparisons.
        let (low, high) = band(Some(1.0), (0.018, 0.982), 1.0);
        assert!(low < 0.71 && (high - 1.0).abs() < 1e-12);
    }
}
