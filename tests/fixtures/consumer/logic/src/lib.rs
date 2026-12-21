//! C3 importer and event subscription probe, owned by design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking-consumer", generate_all });
use exports::mods::ranking_consumer::probe::Guest;
use std::task::{Context, Waker};
use watane::host::state;
struct Consumer;
impl Guest for Consumer {
    /// S619 AC1 / F-API-1: the mod opens the ranking later used for review reads.
    async fn open_review_ranking(space: String) -> String {
        let frame = mods::ranking::api::Frame {
            title: "Films".into(),
            criterion: "Which film is better made?".into(),
            open: true,
            top_k: 1,
            comparer_profiles: vec!["careful".into(), "quick".into()],
            judge_profiles: vec!["craft".into()],
            judge_voices: Vec::new(),
            muted_voices: Vec::new(),
            archived: false,
        };
        match mods::ranking::api::open_ranking(space, frame).await {
            Ok(ranking) => ranking,
            Err(code) => format!("err:{code}"),
        }
    }
    /// S619 AC1/AC2: return just the existing review row fields or the refusal code.
    async fn review_questions(ranking: String) -> String {
        let lens = mods::ranking::api::Lens {
            voices: vec!["people-first".into()],
            basis: "both".into(),
            weights: Vec::new(),
        };
        match mods::ranking::api::next_pairs(ranking, lens, "self".into(), 10).await {
            Ok(rows) => rows.into_iter().map(|row| {
                format!("{}:{}:{}:{}:{}", row.id, row.a, row.b, row.need, row.reason)
            }).collect::<Vec<_>>().join("|"),
            Err(code) => format!("err:{code}"),
        }
    }
    /// S619 AC2: opening a ranking never grants personal inspection.
    async fn self_inspect(ranking: String) -> String {
        let lens = mods::ranking::api::Lens {
            voices: vec!["people-first".into()],
            basis: "both".into(),
            weights: Vec::new(),
        };
        match mods::ranking::api::inspect(ranking, "self".into(), lens).await {
            Ok(_) => "allowed".into(),
            Err(code) => format!("err:{code}"),
        }
    }
    /// S617 #158: a sibling mod cannot read the person's queue or statements via `self`.
    async fn self_read_refused() -> bool {
        let lens = mods::ranking::api::Lens {
            voices: vec!["people-first".into()],
            basis: "both".into(),
            weights: Vec::new(),
        };
        let queue =
            mods::ranking::api::next_pairs("missing".into(), lens.clone(), "self".into(), 1).await;
        let inspection = mods::ranking::api::inspect("missing".into(), "self".into(), lens).await;
        matches!(queue, Err(ref code) if code == "self_read_unavailable")
            && matches!(inspection, Err(ref code) if code == "self_read_unavailable")
    }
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
    async fn declare_claims() -> bool {
        mods::attitudes::api::declare(
            vec![
                "local/ranking#subject.pair".into(),
                "local/ranking#ranking.worklist".into(),
            ],
            Vec::new(),
        )
        .await
        .is_ok()
    }
    async fn turn(ranking: String, role: String, profile: String, pair: Option<String>) -> String {
        let lens = mods::ranking::api::Lens {
            voices: Vec::new(),
            basis: "both".into(),
            weights: Vec::new(),
        };
        match mods::ranking::api::role_turn(ranking, role, profile, lens, pair).await {
            Ok(id) => id,
            Err(error) => format!(
                "err:{}",
                match error {
                    mods::ranking::api::RoleFailure::Refused => "refused",
                    mods::ranking::api::RoleFailure::Unavailable => "unavailable",
                    mods::ranking::api::RoleFailure::Failed => "failed",
                    mods::ranking::api::RoleFailure::ClaimHeld => "claim-held",
                    mods::ranking::api::RoleFailure::SessionLimit => "session-limit",
                    mods::ranking::api::RoleFailure::RoleNotInFrame => "role-not-in-frame",
                    mods::ranking::api::RoleFailure::NoPair => "no-pair",
                }
            ),
        }
    }
    async fn turn_dropped(
        space: String,
        ranking: String,
        role: String,
        profile: String,
        pair: String,
    ) -> String {
        // F-AGT-1: dropping the pending imported C3 call cancels its C1 turn.
        let lens = mods::ranking::api::Lens {
            voices: Vec::new(),
            basis: "both".into(),
            weights: Vec::new(),
        };
        let mut turn = Box::pin(mods::ranking::api::role_turn(
            ranking.clone(),
            role.clone(),
            profile.clone(),
            lens.clone(),
            Some(pair.clone()),
        ));
        let mut context = Context::from_waker(Waker::noop());
        if turn.as_mut().poll(&mut context).is_ready() {
            return "ready".into();
        }
        let mut claim_held = false;
        for _ in 0..100 {
            match mods::attitudes::api::claims(space.clone()).await {
                Ok(claims) => {
                    if claims.iter().any(|claim| claim.item == pair) {
                        claim_held = true;
                        break;
                    }
                }
                Err(code) => {
                    drop(turn);
                    return format!("claims-error:{code}");
                }
            }
        }
        drop(turn);
        if !claim_held {
            return "claim-not-held-before-drop".into();
        }
        "dropped".into()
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
