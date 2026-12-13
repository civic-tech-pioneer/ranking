//! C3 importer and event subscription probe, owned by design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking-consumer", generate_all });
use exports::mods::ranking_consumer::probe::Guest;
use watane::host::state;
struct Consumer;
impl Guest for Consumer {
    async fn ping() -> bool {
        let _ = mods::ranking::api::tier;
        let _ = mods::ranking::api::next_pairs;
        true
    }
    async fn add_subject(ranking: String, subject: String) -> bool {
        mods::ranking::api::add(ranking, vec![subject])
            .await
            .is_ok()
    }
    /// A mod states a prior for the creator: only as a draft, naming its source (S271).
    async fn state_prior(
        ranking: String,
        subject: String,
        per_mille: u32,
        label: String,
        source: String,
    ) -> String {
        match mods::ranking::api::prior(ranking, subject, per_mille, label, source, "draft".into())
            .await
        {
            Ok(id) => id,
            Err(code) => format!("err:{code}"),
        }
    }
    async fn changed_count() -> u32 {
        state::get("changed-count")
            .ok()
            .flatten()
            .and_then(|bytes| String::from_utf8(bytes).ok())
            .and_then(|text| text.parse().ok())
            .unwrap_or(0)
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
