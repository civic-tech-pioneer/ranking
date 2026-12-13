//! Isolated scripted Cr-async order fixture, owned by design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking", generate_all });
use exports::mods::ranking::api::{
    EntryRecord, Frame, Guest, Inspection, Lens, OwnRow, Pair, RankingRecord, RoleFailure, Row,
    Standing,
};
use exports::mods::ranking::script::{Guest as ScriptGuest, Pair as ScriptPair, Row as ScriptRow};
use mods::ranking::changes;
use serde_json::{Value, json};
use watane::host::state;
struct Scripted;
fn load() -> Value {
    state::get("ranking-script")
        .ok()
        .flatten()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_else(|| json!({"order":{},"pairs":{}}))
}
fn save(value: &Value) -> Result<(), String> {
    let bytes = serde_json::to_vec(value).map_err(|_| "encode_error")?;
    state::put("ranking-script", &bytes).map_err(|_| "state_unavailable".into())
}
impl ScriptGuest for Scripted {
    async fn set_order(ranking: String, rows: Vec<ScriptRow>) -> Result<(), String> {
        let mut data = load();
        data["order"][&ranking] = json!(rows.iter().map(|r| json!({"subject":r.subject,"title":r.title,"strength":r.strength_milli,"score":r.score_milli,"comparisons":r.comparisons,"split":r.split,"certainty":r.certainty})).collect::<Vec<_>>());
        save(&data)?;
        state::commit().map_err(|_| "state_unavailable")?;
        let _ = changes::order_changed(ranking).await;
        Ok(())
    }
    async fn set_pairs(ranking: String, pairs: Vec<ScriptPair>) -> Result<(), String> {
        let mut data = load();
        data["pairs"][&ranking] = json!(pairs.iter().map(|p| json!({"id":p.id,"a":p.a,"b":p.b,"need":p.need,"reason":p.reason,"priority":p.priority})).collect::<Vec<_>>());
        save(&data)?;
        state::commit().map_err(|_| "state_unavailable")?;
        let _ = changes::order_changed(ranking).await;
        Ok(())
    }
    async fn clear() -> Result<(), String> {
        state::delete("ranking-script").map_err(|_| "state_unavailable".into())
    }
}
impl Guest for Scripted {
    async fn list(_space: String) -> Result<Vec<RankingRecord>, String> {
        Ok(vec![])
    }
    async fn demo_pair(_space: String) -> Result<Option<String>, String> {
        Ok(None)
    }
    async fn run_demo(space: String) -> Result<String, String> {
        Ok(format!("ranking:{space}"))
    }
    async fn open_ranking(space: String, _frame: Frame) -> Result<String, String> {
        Ok(format!("ranking:{space}"))
    }
    async fn set_frame(_ranking: String, _frame: Frame) -> Result<(), String> {
        Ok(())
    }
    async fn archive(_ranking: String) -> Result<(), String> {
        Ok(())
    }
    async fn entries(ranking: String) -> Result<Vec<EntryRecord>, String> {
        Ok(Self::order(
            ranking,
            Lens {
                voices: vec![],
                basis: "both".into(),
                weights: vec![],
            },
        )
        .await?
        .into_iter()
        .map(|r| EntryRecord {
            subject: r.subject,
            title: r.title,
            body: String::new(),
            included: true,
        })
        .collect())
    }
    async fn add(_ranking: String, _subjects: Vec<String>) -> Result<(), String> {
        Ok(())
    }
    async fn create_entry(
        _ranking: String,
        _title: String,
        _body: String,
        _link: String,
    ) -> Result<String, String> {
        Ok("draft:scripted".into())
    }
    async fn remove(_ranking: String, _subjects: Vec<String>) -> Result<(), String> {
        Ok(())
    }
    async fn prefer(
        _ranking: String,
        _a: String,
        _b: String,
        _choice: String,
        _basis: String,
        _mode: String,
    ) -> Result<String, String> {
        Ok("draft:scripted".into())
    }
    async fn tier(
        _ranking: String,
        _subject: String,
        _tier: String,
        _mode: String,
    ) -> Result<String, String> {
        Ok("draft:scripted".into())
    }
    async fn prior(
        _ranking: String,
        _subject: String,
        _per_mille: u32,
        _label: String,
        _source: String,
        _mode: String,
    ) -> Result<String, String> {
        Ok("draft:scripted".into())
    }
    async fn choose_prior(_ranking: String, _prior: String) -> Result<(), String> {
        Ok(())
    }
    async fn chosen_prior(_ranking: String) -> Result<String, String> {
        Ok("stated".into())
    }
    async fn standings(ranking: String, lens: Lens, k: u32) -> Result<Vec<Standing>, String> {
        Ok(Self::order(ranking, lens)
            .await?
            .into_iter()
            .enumerate()
            .map(|(i, r)| Standing {
                subject: r.subject,
                title: r.title,
                fused_milli: Some(r.score_milli),
                tier_label: String::new(),
                strength_milli: Some(r.strength_milli),
                prior_milli: None,
                prior_label: String::new(),
                prior_source: String::new(),
                comparisons: r.comparisons,
                split: r.split,
                certainty: if k == 0 || i < k as usize {
                    r.certainty
                } else {
                    String::new()
                },
                low_milli: r.score_milli,
                high_milli: r.score_milli,
                places: vec![],
            })
            .collect())
    }
    async fn order_version(_ranking: String) -> Result<u64, String> {
        Ok(0)
    }
    async fn order(ranking: String, _lens: Lens) -> Result<Vec<Row>, String> {
        let data = load();
        Ok(data["order"][&ranking]
            .as_array()
            .into_iter()
            .flatten()
            .map(|r| Row {
                subject: r["subject"].as_str().unwrap_or_default().into(),
                title: r["title"].as_str().unwrap_or_default().into(),
                strength_milli: r["strength"].as_u64().unwrap_or_default() as u32,
                score_milli: r["score"].as_u64().unwrap_or_default() as u32,
                comparisons: r["comparisons"].as_u64().unwrap_or_default() as u32,
                split: r["split"].as_bool().unwrap_or_default(),
                certainty: r["certainty"].as_str().unwrap_or_default().into(),
            })
            .collect())
    }
    async fn top(ranking: String, lens: Lens, k: u32) -> Result<Vec<Row>, String> {
        Ok(Self::order(ranking, lens)
            .await?
            .into_iter()
            .take(k as usize)
            .collect())
    }
    async fn own(_ranking: String, _author: String, _lens: Lens) -> Result<Vec<OwnRow>, String> {
        Ok(vec![])
    }
    async fn next_pairs(
        ranking: String,
        _lens: Lens,
        _taker: String,
        count: u32,
    ) -> Result<Vec<Pair>, String> {
        let data = load();
        Ok(data["pairs"][&ranking]
            .as_array()
            .into_iter()
            .flatten()
            .take(count as usize)
            .map(|p| Pair {
                id: p["id"].as_str().unwrap_or_default().into(),
                a: p["a"].as_str().unwrap_or_default().into(),
                b: p["b"].as_str().unwrap_or_default().into(),
                need: p["need"].as_str().unwrap_or_default().into(),
                reason: p["reason"].as_str().unwrap_or_default().into(),
                priority: p["priority"].as_u64().unwrap_or_default() as u32,
            })
            .collect())
    }
    async fn inspect(
        _ranking: String,
        _target: String,
        _lens: Lens,
    ) -> Result<Vec<Inspection>, String> {
        Ok(vec![])
    }
    async fn pending_drafts(_ranking: String) -> Result<Vec<Inspection>, String> {
        Ok(vec![])
    }
    async fn open_attitudes() -> Result<(), String> {
        Ok(())
    }
    async fn role_turn(
        _ranking: String,
        _role: String,
        _profile: String,
        _lens: Lens,
        _pair: Option<String>,
    ) -> Result<String, RoleFailure> {
        Ok("attitude:scripted".into())
    }
}
export!(Scripted);
