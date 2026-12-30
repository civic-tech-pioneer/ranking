//! S627 direct C3 caller and event probe, owned by design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking-consumer", generate_all });
use exports::mods::ranking_consumer::probe::{BulkPreference, BulkPrior, Guest};
use watane::host::state;

struct Consumer;
impl Guest for Consumer {
    async fn bulk(ranking: String, priors: Vec<BulkPrior>, preferences: Vec<BulkPreference>) -> String {
        let priors = priors.into_iter().map(|p| mods::ranking::api::AgentPrior {
            subject: p.subject, per_mille: p.per_mille, label: p.label, source: p.source
        }).collect();
        let preferences = preferences.into_iter().map(|p| mods::ranking::api::AgentPreference {
            a: p.a, b: p.b, choice: p.choice, basis: p.basis
        }).collect();
        match mods::ranking::api::replace_agent_set(ranking, priors, preferences).await {
            Ok(r) => format!("{}|{}|{}", r.stated, r.retracted, r.unchanged),
            Err(e) => format!("err:{e}"),
        }
    }
    async fn read_bulk(ranking: String) -> String {
        match mods::ranking::api::agent_set(ranking).await {
            Ok(set) => format!("{};{}", set.priors.into_iter().map(|p| format!("{}|{}|{}|{}", p.subject, p.per_mille, p.label, p.source)).collect::<Vec<_>>().join(","),
                set.preferences.into_iter().map(|p| format!("{}|{}|{}|{}", p.a, p.b, p.choice, p.basis)).collect::<Vec<_>>().join(",")),
            Err(e) => format!("err:{e}"),
        }
    }
    async fn direct(ranking: String, kind: String, a: String, b: String, value: String, voice: String) -> String {
        let result = match kind.as_str() {
            "prefer" => mods::ranking::api::prefer_as(ranking, a, b, value, "opinion".into(), voice).await,
            "other-prefer" => Ok(mods::ranking_governor::probe::direct_prefer(ranking, a, b, value, voice).await),
            "tier" => mods::ranking::api::tier_as(ranking, a, value, voice).await,
            "prior" => mods::ranking::api::prior_as(ranking, a, value.parse().unwrap_or(0), b, "probe".into(), voice).await,
            "pin" => mods::ranking::api::pin_as(ranking, a, value == "in", voice).await,
            "draft-prior" => mods::ranking::api::prior(ranking, a, value.parse().unwrap_or(0), b, "probe".into(), "draft".into()).await,
            _ => Err("invalid_kind".into()),
        };
        result.unwrap_or_else(|code| format!("err:{code}"))
    }
    async fn retract_direct(ranking: String, kind: String, a: String, b: Option<String>, voice: String) -> String {
        match mods::ranking::api::retract_as(ranking, a, b, kind, voice).await {
            Ok(()) => "ok".into(),
            Err(code) => format!("err:{code}"),
        }
    }
    async fn attr(ranking: String, ids: Vec<String>) -> String {
        match mods::ranking::api::attributions(ranking, ids).await {
            Ok(rows) => rows.into_iter().map(|row| format!("{}|{}|{}", row.id, row.stated_by, row.named_mod.unwrap_or_default()))
                .collect::<Vec<_>>().join(";"),
            Err(code) => format!("err:{code}"),
        }
    }
    async fn voice_names(ranking: String) -> String {
        match mods::ranking::api::agent_voices(ranking).await {
            Ok(voices) => voices.join(";"),
            Err(code) => format!("err:{code}"),
        }
    }
    async fn ping() -> bool { true }
    async fn changed_count() -> u32 {
        state::get("changed-count").ok().flatten()
            .and_then(|bytes| String::from_utf8(bytes).ok())
            .and_then(|text| text.parse().ok()).unwrap_or(0)
    }
}
impl exports::mods::ranking::changes::Guest for Consumer {
    async fn order_changed(_ranking: String) -> Result<(), watane::host::refusal::Code> {
        let next = Consumer::changed_count().await.saturating_add(1);
        let _ = state::put("changed-count", next.to_string().as_bytes());
        Ok(())
    }
}
export!(Consumer);
