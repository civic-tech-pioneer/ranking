//! Ranking C3 adapter over the attitudes store, owned by design/TECHNICAL.md sections 1–6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking", generate_all });
#[expect(dead_code, reason = "C1's pinned aggregate includes the shared oracle")]
mod attitudes_agg;
mod fit;
mod fuse;
use exports::mods::ranking::api::{
    AgentPreference, AgentPrior, AgentSetResult, AgentSetSnapshot, AuthorPlace, EntryInspectionSet,
    EntryRecord, Frame, Guest, Inspection, Lens, OwnRow, Pair, RankingRecord, RoleFailure, Row,
    Standing, StatementAttribution, ViewStamp,
};
use mods::attitudes::api as host_api;
mod api {
    use super::host_api;
    #[cfg(test)]
    pub use host_api::Provenance;
    pub use host_api::{Attitude, ReplacementEntry, SourceProvenance, SubjectRecord};
    pub async fn declare(reads: &[String], writes: &[String]) -> Result<(), String> {
        host_api::declare(reads.to_vec(), writes.to_vec()).await
    }
    pub async fn subject(
        space: &str,
        kind: &str,
        title: &str,
        body: &str,
        refs: &[String],
    ) -> Result<String, String> {
        host_api::subject(
            space.into(),
            kind.into(),
            title.into(),
            body.into(),
            refs.to_vec(),
        )
        .await
    }
    pub async fn get(id: &str) -> Result<Option<SubjectRecord>, String> {
        host_api::get(id.into()).await
    }
    pub async fn state(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
    ) -> Result<String, String> {
        host_api::state(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
        )
        .await
    }
    #[expect(
        clippy::too_many_arguments,
        reason = "C1 state-as fields are fixed by WIT"
    )]
    pub async fn state_as(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
        named_mod: Option<String>,
    ) -> Result<String, String> {
        host_api::state_as(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
            named_mod,
        )
        .await
    }
    pub async fn retract_as(
        space: &str,
        subject: &str,
        kind: &str,
        voice: &str,
        named_mod: Option<String>,
    ) -> Result<(), String> {
        host_api::retract_as(
            space.into(),
            subject.into(),
            kind.into(),
            voice.into(),
            named_mod,
        )
        .await
    }
    pub async fn replace_agent_set(
        space: &str,
        within: &str,
        kinds: Vec<String>,
        entries: Vec<host_api::ReplacementEntry>,
        named_mod: String,
    ) -> Result<host_api::ReplacementResult, String> {
        host_api::replace_agent_set(space.into(), within.into(), kinds, entries, Some(named_mod))
            .await
    }
    pub async fn attributions(
        space: &str,
        ids: &[String],
    ) -> Result<Vec<host_api::StatementAttribution>, String> {
        host_api::attributions(space.into(), ids.to_vec()).await
    }
    pub async fn draft(
        space: &str,
        subject: &str,
        kind: &str,
        value: &[u8],
        basis: &str,
        prov: &SourceProvenance,
        voice: &str,
    ) -> Result<String, String> {
        host_api::draft(
            space.into(),
            subject.into(),
            kind.into(),
            value.to_vec(),
            basis.into(),
            prov.clone(),
            voice.into(),
        )
        .await
    }
    pub async fn current(
        space: &str,
        kinds: &[String],
        subjects: Option<&[String]>,
    ) -> Result<Vec<Attitude>, String> {
        host_api::current(
            space.into(),
            kinds.to_vec(),
            subjects.map(<[String]>::to_vec),
        )
        .await
    }
    pub async fn changed_spaces(marker: Option<String>) -> Result<host_api::ChangeSet, String> {
        host_api::changed_spaces(marker).await
    }
    pub async fn drafts(space: &str) -> Result<Vec<Attitude>, String> {
        host_api::drafts(space.into()).await
    }
    pub async fn declare_role(
        name: &str,
        profile: &str,
        worklist: &str,
        item_kind: &str,
        output_kind: &str,
        basis: &str,
        mode: &str,
    ) -> Result<(), String> {
        host_api::declare_role(
            name.into(),
            profile.into(),
            worklist.into(),
            item_kind.into(),
            output_kind.into(),
            basis.into(),
            mode.into(),
        )
        .await
    }
    pub async fn replay(
        space: &str,
        name: &str,
        item: &str,
        value: &[u8],
    ) -> Result<String, String> {
        host_api::replay(space.into(), name.into(), item.into(), value.to_vec()).await
    }
    pub async fn role_turn_detailed(
        space: &str,
        name: &str,
        item: &str,
        ttl: u64,
    ) -> Result<String, host_api::RoleFailureDetailed> {
        host_api::role_turn_detailed(space.into(), name.into(), item.into(), ttl).await
    }
}

use mods::ranking::changes;
use serde_json::{Value, json};
#[cfg(test)]
use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet};
use watane::host::{caller, manage, state};

#[cfg(test)]
thread_local! {
    static TEST_HOST_IDENTITY: RefCell<Result<&'static str, ()>> = const { RefCell::new(Ok("local/ranking")) };
}

/// A checked executing-mod name. It is stable for the lifetime of a component instance; only a
/// successful host answer is cached. The immediate caller is deliberately read separately.
fn own_identity() -> Result<&'static str, String> {
    #[cfg(test)]
    {
        TEST_HOST_IDENTITY.with(|host| {
            host.borrow()
                .map_err(|_| "self_identity_unavailable".into())
        })
    }
    #[cfg(not(test))]
    {
        use std::sync::OnceLock;
        static ID: OnceLock<String> = OnceLock::new();
        if let Some(id) = ID.get() {
            return Ok(id);
        }
        let id = caller::self_identity().map_err(|_| "self_identity_unavailable")?;
        let _ = ID.set(id);
        ID.get()
            .map(String::as_str)
            .ok_or_else(|| "self_identity_unavailable".into())
    }
}

fn owned_kind(identity: &str, suffix: &str) -> String {
    format!("{identity}#{suffix}")
}
fn owned_role_voice(identity: &str, role: &str, profile: &str) -> String {
    format!("agent:{identity}/{role}-{profile}/{profile}")
}
fn enabled_role_voice(
    frame: &Frame,
    identity: &str,
    role: &str,
    profile: &str,
) -> Result<String, String> {
    if role == format!("comparer-{profile}")
        && frame.comparer_profiles.contains(&profile.to_string())
    {
        return Ok(owned_role_voice(identity, "comparer", profile));
    }
    if role == format!("judge-{profile}") && frame.judge_profiles.contains(&profile.to_string()) {
        return Ok(owned_role_voice(identity, "judge", profile));
    }
    Err("role_not_in_frame".into())
}

fn role_turn_taker(frame: &Frame, role: &str, profile: &str) -> Result<String, RoleFailure> {
    let identity = own_identity().map_err(|_| RoleFailure::Failed)?;
    enabled_role_voice(frame, identity, role, profile).map_err(|_| RoleFailure::RoleNotInFrame)
}

macro_rules! own_static {
    ($name:ident, $getter:ident, $suffix:literal) => {
        #[cfg(test)]
        const $name: &str = concat!("local/", "ranking#", $suffix);
        #[cfg(not(test))]
        static $name: std::sync::LazyLock<&'static str> = std::sync::LazyLock::new(|| {
            Box::leak(
                owned_kind(own_identity().expect("identity checked at entry"), $suffix)
                    .into_boxed_str(),
            )
        });
        fn $getter() -> &'static str {
            #[cfg(test)]
            {
                $name
            }
            #[cfg(not(test))]
            {
                *$name
            }
        }
    };
}
own_static!(RANKING, ranking_kind, "subject.ranking");
own_static!(ITEM, item_kind, "subject.item");
own_static!(ENTRY, entry_kind, "subject.entry");
own_static!(PAIR, pair_kind, "subject.pair");
own_static!(FRAME, frame_kind, "ranking.frame");
own_static!(INCLUDE, include_kind, "ranking.include");
own_static!(PREFER, prefer_kind, "ranking.prefer");
own_static!(PIN, pin_kind, "ranking.pin");
own_static!(WORK, work_kind, "ranking.worklist");
own_static!(TIER, tier_kind, "ranking.tier");
own_static!(PRIOR, prior_kind_name, "ranking.prior");
const CHANGED_MARKER: &str = "ranking-changed-marker";
#[cfg(test)]
const KINDS: [&str; 11] = [
    RANKING, ITEM, ENTRY, PAIR, FRAME, INCLUDE, PREFER, WORK, TIER, PRIOR, PIN,
];
#[cfg(not(test))]
static KINDS: std::sync::LazyLock<[&'static str; 11]> = std::sync::LazyLock::new(|| {
    [
        *RANKING, *ITEM, *ENTRY, *PAIR, *FRAME, *INCLUDE, *PREFER, *WORK, *TIER, *PRIOR, *PIN,
    ]
});
/// The kinds every read of a ranking needs; a tier or prior is read only when the frame chose it,
/// so a participant who approved S249's kinds keeps a working ranking with prior `none`.
#[cfg(test)]
const READ: [&str; 3] = [FRAME, INCLUDE, PREFER];
#[cfg(not(test))]
static READ: std::sync::LazyLock<[&'static str; 3]> =
    std::sync::LazyLock::new(|| [*FRAME, *INCLUDE, *PREFER]);
const PRIORS: [&str; 3] = ["none", "tiers", "stated"];

fn local() -> Value {
    state::get("ranking-index")
        .ok()
        .flatten()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_else(|| json!({"rankings": {}, "entries": {}, "pairs": {}, "reads": []}))
}
fn save(data: &Value) -> Result<(), String> {
    let encoded = serde_json::to_vec(data).map_err(|_| "encode_error")?;
    state::put("ranking-index", &encoded).map_err(|_| "state_unavailable")?;
    Ok(())
}
async fn declare(extra: &[String], persist: bool) -> Result<(), String> {
    let mut data = local();
    let mut reads: Vec<String> = KINDS.iter().map(|kind| (*kind).to_string()).collect();
    reads.extend(
        data["reads"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .map(str::to_string),
    );
    reads.extend(extra.iter().cloned());
    reads.sort();
    reads.dedup();
    let writes: Vec<String> = KINDS.iter().map(|kind| (*kind).to_string()).collect();
    if data["declared"] != true || data["reads"] != json!(reads) || data["writes"] != json!(writes)
    {
        api::declare(&reads, &writes).await?;
        data["reads"] = json!(reads);
        data["writes"] = json!(writes);
        data["declared"] = json!(true);
        if persist {
            save(&data)?;
        }
    }
    Ok(())
}
fn kind_of(id: &str) -> Result<String, String> {
    id.rsplit_once(':')
        .map(|(kind, _)| kind.to_string())
        .ok_or("invalid_subject".into())
}
fn voice() -> String {
    format!(
        "agent:{}",
        own_identity().expect("identity checked at entry")
    )
}
fn provenance() -> api::SourceProvenance {
    api::SourceProvenance {
        source: own_source(own_identity().expect("identity checked at entry")),
    }
}
fn own_source(identity: &str) -> String {
    if identity.split_once('/') == Some(("local", "ranking")) {
        "ranking".into()
    } else {
        identity.into()
    }
}
fn page_source(identity: &str) -> String {
    format!("{} page", own_source(identity))
}
/// The provenance source of a draft ranking writes for its caller: `ranking` for the page, the
/// calling mod's or agent's identity otherwise, so a draft names who asked for it (TECHNICAL 6).
fn draft_source(who: &str, identity: &str) -> String {
    if who == "page" {
        own_source(own_identity().expect("identity checked at entry"))
    } else {
        identity.into()
    }
}
/// Direct statements from a mod name the immediate host caller, never a request field.
fn direct_caller(voice: &str, who: &str, identity: &str) -> Result<Option<String>, String> {
    if !matches!(voice, "self" | "agent") {
        return Err("invalid_voice".into());
    }
    if who.starts_with("agent:") {
        return Err("external_voice_unavailable".into());
    }
    if who == "page" {
        return if voice == "self" {
            Ok(None)
        } else {
            Err("invalid_voice".into())
        };
    }
    if who.starts_with("mod:") {
        return Ok(Some(identity.into()));
    }
    Err("invalid_caller".into())
}
/// A bulk set is always the calling mod's agent voice (TECHNICAL 6, 10).
fn set_caller(who: &str, identity: &str) -> Result<String, String> {
    if who == "page" {
        return Err("page_voice_unavailable".into());
    }
    if who.starts_with("agent:") {
        return Err("external_voice_unavailable".into());
    }
    if !who.starts_with("mod:") || identity.is_empty() {
        return Err("invalid_caller".into());
    }
    Ok(identity.into())
}
fn caller_prior_source(stored: &str, named_mod: &str) -> String {
    stored
        .strip_prefix(&format!("{named_mod}: "))
        .unwrap_or(stored)
        .into()
}
/// A created item's body: the body, then the link on its own last line, with no empty line.
fn entry_body(body: &str, link: &str) -> String {
    match (body.is_empty(), link.is_empty()) {
        (_, true) => body.into(),
        (true, false) => link.into(),
        (false, false) => format!("{body}\n{link}"),
    }
}
async fn record(id: &str) -> Result<api::SubjectRecord, String> {
    kind_of(id)?;
    api::get(id)
        .await
        .and_then(|item| item.ok_or("subject_missing".into()))
}
fn frame_json(frame: &Frame, prior: &str) -> Value {
    json!({"prior":prior,"title":frame.title,"criterion":frame.criterion,"open":frame.open,"top_k":frame.top_k,
        "comparer_profiles":frame.comparer_profiles,"judge_profiles":frame.judge_profiles,
        "judge_voices":frame.judge_voices,"muted_voices":frame.muted_voices,"archived":frame.archived})
}
fn string_array(value: &Value) -> Vec<String> {
    value
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .map(str::to_string)
        .collect()
}
fn frame_from(value: &Value) -> Frame {
    Frame {
        title: value["title"].as_str().unwrap_or_default().into(),
        criterion: value["criterion"].as_str().unwrap_or_default().into(),
        open: value["open"].as_bool().unwrap_or(false),
        top_k: value["top_k"].as_u64().filter(|k| *k > 0).unwrap_or(5) as u32,
        comparer_profiles: string_array(&value["comparer_profiles"]),
        judge_profiles: string_array(&value["judge_profiles"]),
        judge_voices: string_array(&value["judge_voices"]),
        muted_voices: string_array(&value["muted_voices"]),
        archived: value["archived"].as_bool().unwrap_or(false),
    }
}
/// The stored prior choice; a frame written before S271 has none.
fn prior_from(value: &Value) -> String {
    value["prior"]
        .as_str()
        .filter(|prior| PRIORS.contains(prior))
        .unwrap_or("none")
        .into()
}
async fn frame_for(ranking: &str) -> Result<(api::SubjectRecord, Frame), String> {
    stored_frame(ranking)
        .await
        .map(|(subject, frame, _)| (subject, frame))
}
async fn stored_frame(ranking: &str) -> Result<(api::SubjectRecord, Frame, String), String> {
    let subject = record(ranking).await?;
    if subject.kind != ranking_kind() {
        return Err("not_ranking".into());
    }
    let data = api::current(
        &subject.space,
        &[frame_kind().into()],
        Some(&[ranking.into()]),
    )
    .await?;
    let newest = data
        .iter()
        .max_by_key(|attitude| attitude.seq)
        .ok_or("frame_missing")?;
    let parsed: Value = serde_json::from_slice(&newest.value).map_err(|_| "invalid_frame")?;
    Ok((subject, frame_from(&parsed), prior_from(&parsed)))
}
async fn declare_frame_roles(frame: &Frame) -> Result<(), String> {
    for profile in &frame.comparer_profiles {
        api::declare_role(
            &format!("comparer-{profile}"),
            profile,
            work_kind(),
            pair_kind(),
            prefer_kind(),
            "opinion",
            "stated",
        )
        .await?;
    }
    for profile in &frame.judge_profiles {
        api::declare_role(
            &format!("judge-{profile}"),
            profile,
            work_kind(),
            pair_kind(),
            prefer_kind(),
            "assessment",
            "stated",
        )
        .await?;
    }
    Ok(())
}
async fn write_frame(
    subject: &api::SubjectRecord,
    frame: &Frame,
    prior: &str,
) -> Result<(), String> {
    declare_frame_roles(frame).await?;
    let value = serde_json::to_vec(&frame_json(frame, prior)).map_err(|_| "encode_error")?;
    api::state(
        &subject.space,
        &subject.id,
        frame_kind(),
        &value,
        "opinion",
        &provenance(),
        &voice(),
    )
    .await?;
    Ok(())
}
/// Construct a ranking subject without publishing its frame attitude.
async fn construct_ranking(space: &str, frame: &Frame) -> Result<String, String> {
    api::subject(space, ranking_kind(), &frame.title, &frame.criterion, &[]).await
}
async fn construct_entry(
    ranking: &str,
    space: &str,
    title: &str,
    body: &str,
) -> Result<(String, String), String> {
    let item = api::subject(space, item_kind(), title, body, &[ranking.into()]).await?;
    let entry = api::subject(
        space,
        entry_kind(),
        title,
        "",
        &[ranking.into(), item.clone()],
    )
    .await?;
    let mut index = local();
    index["entries"][ranking][&item] = json!({"id":entry,"title":title,"body":body});
    save(&index)?;
    Ok((item, entry))
}
async fn publish_entry(space: &str, entry: &str) -> Result<(), String> {
    api::state(
        space,
        entry,
        include_kind(),
        b"in",
        "opinion",
        &provenance(),
        &voice(),
    )
    .await?;
    Ok(())
}
fn entry_id(index: &Value, ranking: &str, subject: &str) -> Option<String> {
    index["entries"][ranking][subject]
        .as_str()
        .or_else(|| index["entries"][ranking][subject]["id"].as_str())
        .map(str::to_string)
}
/// An entry is included while its newest `ranking.include` mark is `in`.
fn included(current: &[api::Attitude], entry: &str) -> bool {
    current
        .iter()
        .filter(|a| a.kind == include_kind() && a.subject == entry)
        .max_by_key(|a| a.seq)
        .is_some_and(|a| a.value == b"in")
}
/// The space a ranking lives in, from the index.
fn space_of(index: &Value, ranking: &str) -> Result<String, String> {
    index["rankings"][ranking]["space"]
        .as_str()
        .map(str::to_string)
        .ok_or("ranking_missing".into())
}
fn pair_id(index: &Value, ranking: &str, a: &str, b: &str) -> Option<String> {
    let key = format!("{a}|{b}");
    index["pairs"][ranking][key].as_str().map(str::to_string)
}
fn pair_cache_key(ranking: &str, a: &str, b: &str) -> String {
    format!("ranking-pair:{ranking}|{a}|{b}")
}
fn cached_pair(ranking: &str, a: &str, b: &str) -> Result<Option<String>, String> {
    state::get(&pair_cache_key(ranking, a, b))
        .map_err(|_| "state_unavailable".to_string())?
        .map(|bytes| String::from_utf8(bytes).map_err(|_| "invalid_pair_cache".to_string()))
        .transpose()
}
fn index_pair(ranking: &str, a: &str, b: &str, id: &str) -> Result<(), String> {
    let mut index = local();
    if pair_id(&index, ranking, a, b).as_deref() != Some(id) {
        index["pairs"][ranking][format!("{a}|{b}")] = json!(id);
        save(&index)?;
    }
    Ok(())
}
/// A role turn links the pair before awaiting C1; only an index conflict is retried.
fn commit_pair_link(ranking: &str, a: &str, b: &str, id: &str) -> Result<(), String> {
    for _ in 0..3 {
        index_pair(ranking, a, b, id)?;
        match state::commit() {
            Ok(()) => return Ok(()),
            Err(state::StateError::Conflict) => continue,
            Err(_) => return Err("state_unavailable".into()),
        }
    }
    Err("conflict".into())
}
struct Snapshot {
    frame: Frame,
    /// The chosen prior: `none`, `tiers` or `stated`.
    prior: String,
    /// Entry subject (`ranking.entry`) to the subject it orders.
    entry_ids: BTreeMap<String, String>,
    entries: Vec<(String, String, String)>,
    pairs: BTreeMap<String, (String, String)>,
    attitudes: Vec<api::Attitude>,
}

/// Plan the entire mod set without host writes, including the subjects that need pair creation.
type PlannedPair = (String, String, String, String);
type AgentSetPlan = (Vec<api::ReplacementEntry>, Vec<PlannedPair>);
fn plan_agent_set(
    view: &Snapshot,
    named_mod: &str,
    priors: Vec<AgentPrior>,
    preferences: Vec<AgentPreference>,
) -> Result<AgentSetPlan, String> {
    if priors.len().saturating_add(preferences.len()) > 1024 {
        return Err("list_too_large".into());
    }
    if view.prior != "stated" && !priors.is_empty() {
        return Err("prior_not_stated".into());
    }
    let entries: BTreeSet<&str> = view.entries.iter().map(|(id, _, _)| id.as_str()).collect();
    let mut keys = BTreeSet::new();
    let mut planned = Vec::new();
    for prior in priors {
        if !entries.contains(prior.subject.as_str()) {
            return Err("entry_missing".into());
        }
        if prior.per_mille > 1000 {
            return Err("invalid_prior".into());
        }
        let label = prior.label.trim();
        if label.is_empty() {
            return Err("empty_label".into());
        }
        if label.chars().count() > 120 {
            return Err("label_too_long".into());
        }
        let source = prior.source.trim();
        if source.is_empty() {
            return Err("source_required".into());
        }
        if !keys.insert(format!("prior:{}", prior.subject)) {
            return Err("duplicate_entry".into());
        }
        let source = format!("{named_mod}: {source}");
        let value =
            serde_json::to_vec(&json!({"per_mille":prior.per_mille,"label":label,"source":source}))
                .map_err(|_| "encode_error")?;
        if value.len() > 4096 {
            return Err("value_too_large".into());
        }
        let entry = view
            .entry_ids
            .iter()
            .find(|(_, id)| *id == &prior.subject)
            .map(|(entry, _)| entry.clone())
            .ok_or("entry_missing")?;
        planned.push(api::ReplacementEntry {
            subject: entry,
            kind: prior_kind_name().into(),
            value,
            basis: "opinion".into(),
            prov: api::SourceProvenance { source },
        });
    }
    let mut pairs = Vec::new();
    for pref in preferences {
        if pref.a == pref.b {
            return Err("same_entry".into());
        }
        if !entries.contains(pref.a.as_str()) || !entries.contains(pref.b.as_str()) {
            return Err("entry_missing".into());
        }
        if !matches!(pref.choice.as_str(), "a" | "b" | "equal")
            || !matches!(pref.basis.as_str(), "opinion" | "assessment")
        {
            return Err("invalid_preference".into());
        }
        let (a, b) = if pref.a < pref.b {
            (pref.a.clone(), pref.b.clone())
        } else {
            (pref.b.clone(), pref.a.clone())
        };
        if !keys.insert(format!("prefer:{a}|{b}")) {
            return Err("duplicate_entry".into());
        }
        let value = if pref.choice == "equal" {
            "equal"
        } else if (pref.choice == "a" && pref.a == a) || (pref.choice == "b" && pref.b == a) {
            "a"
        } else {
            "b"
        };
        pairs.push((a, b, value.to_string(), pref.basis));
    }
    Ok((planned, pairs))
}

/// A read's sole C1 read covers the frame, membership, and preferences.
async fn snapshot(ranking: &str) -> Result<Snapshot, String> {
    snapshot_in(&local(), ranking).await
}
async fn snapshot_for_lens(ranking: &str, lens: &Lens) -> Result<Snapshot, String> {
    let mut view = snapshot(ranking).await?;
    if is_people_first(lens) || names_agents(lens) {
        let space = space_of(&local(), ranking)?;
        view.attitudes
            .extend(api::current(&space, &[pin_kind().into()], None).await?);
    }
    Ok(view)
}
/// `snapshot` over an index the caller already read, so a call reads the index once (#81).
async fn snapshot_in(index: &Value, ranking: &str) -> Result<Snapshot, String> {
    let space = space_of(index, ranking)?;
    let mut current = api::current(&space, &read_kinds(), None).await?;
    let view = snapshot_from(index, ranking, &current)?;
    let Some(kind) = prior_kind(&view.prior) else {
        return Ok(view);
    };
    match api::current(&space, &[kind.into()], None).await {
        Ok(rows) => current.extend(rows),
        Err(error) if optional_prior_unavailable(&error) => {
            let mut view = view;
            view.prior = "none".into();
            return Ok(view);
        }
        Err(error) => return Err(error),
    }
    snapshot_from(index, ranking, &current)
}
/// The kind a prior choice reads: `ranking.tier` for tiers, `ranking.prior` for stated priors.
fn prior_kind(prior: &str) -> Option<&'static str> {
    match prior {
        "tiers" => Some(tier_kind()),
        "stated" => Some(prior_kind_name()),
        _ => None,
    }
}
fn snapshot_from(
    index: &Value,
    ranking: &str,
    current: &[api::Attitude],
) -> Result<Snapshot, String> {
    let newest = current
        .iter()
        .filter(|a| a.subject == ranking && a.kind == frame_kind())
        .max_by_key(|a| a.seq)
        .ok_or("frame_missing")?;
    let parsed: Value = serde_json::from_slice(&newest.value).map_err(|_| "invalid_frame")?;
    let frame = frame_from(&parsed);
    let mut entries = Vec::new();
    let mut entry_ids = BTreeMap::new();
    if let Some(mapped) = index["entries"][ranking].as_object() {
        for (subject, info) in mapped {
            let Some(entry) = entry_id(index, ranking, subject) else {
                continue;
            };
            entry_ids.insert(entry.clone(), subject.clone());
            if included(current, &entry) {
                entries.push((
                    subject.clone(),
                    info["title"].as_str().unwrap_or(subject).into(),
                    info["body"].as_str().unwrap_or_default().into(),
                ));
            }
        }
    }
    let mut pairs = BTreeMap::new();
    if let Some(mapped) = index["pairs"][ranking].as_object() {
        for (key, value) in mapped {
            if let (Some((a, b)), Some(id)) = (key.split_once('|'), value.as_str()) {
                pairs.insert(id.to_string(), (a.to_string(), b.to_string()));
            }
        }
    }
    Ok(Snapshot {
        prior: prior_from(&parsed),
        frame,
        entry_ids,
        entries,
        pairs,
        attitudes: current.to_vec(),
    })
}
fn read_kinds() -> Vec<String> {
    READ.iter().map(|kind| (*kind).to_string()).collect()
}
/// A pair offered by the worklist lives under its own state key until a preference or role turn
/// writes on it. Two readers can race on that key without rewriting the whole ranking index.
async fn work_pair(ranking: &str, a: &str, b: &str, view: &Snapshot) -> Result<String, String> {
    let index = local();
    if let Some(id) = pair_id(&index, ranking, a, b) {
        return Ok(id);
    }
    let space = space_of(&index, ranking)?;
    let first = view
        .entries
        .iter()
        .find(|e| e.0 == a)
        .ok_or("entry_missing")?;
    let second = view
        .entries
        .iter()
        .find(|e| e.0 == b)
        .ok_or("entry_missing")?;
    let key = pair_cache_key(ranking, a, b);
    for _ in 0..3 {
        if let Some(id) = cached_pair(ranking, a, b)? {
            return Ok(id);
        }
        let id = api::subject(
            &space,
            pair_kind(),
            &format!("{} or {}?", first.1, second.1),
            &format!(
                "Criterion: {}\nA: {}\n{}\nB: {}\n{}",
                view.frame.criterion, first.1, first.2, second.1, second.2
            ),
            &[ranking.into(), a.into(), b.into()],
        )
        .await?;
        state::put(&key, id.as_bytes()).map_err(|_| "state_unavailable")?;
        match state::commit() {
            Ok(()) => return Ok(id),
            Err(state::StateError::Conflict) => continue,
            Err(_) => return Err("state_unavailable".into()),
        }
    }
    Err("conflict".into())
}
async fn ensure_pair(ranking: &str, a: &str, b: &str, view: &Snapshot) -> Result<String, String> {
    let id = work_pair(ranking, a, b, view).await?;
    index_pair(ranking, a, b, &id)?;
    Ok(id)
}
async fn known_pair(ranking: &str, id: &str) -> Result<Option<(String, String)>, String> {
    let index = local();
    if let Some(mapped) = index["pairs"][ranking].as_object() {
        for (key, value) in mapped {
            if value.as_str() == Some(id)
                && let Some((a, b)) = key.split_once('|')
            {
                return Ok(Some((a.into(), b.into())));
            }
        }
    }
    let Some(subject) = api::get(id).await? else {
        return Ok(None);
    };
    if subject.kind != pair_kind() || subject.refs.len() != 3 || subject.refs[0] != ranking {
        return Ok(None);
    }
    let (a, b) = (&subject.refs[1], &subject.refs[2]);
    if cached_pair(ranking, a, b)?.as_deref() == Some(id) {
        Ok(Some((a.clone(), b.clone())))
    } else {
        Ok(None)
    }
}
fn lens_weight(lens: &Lens, frame: &Frame, attitude: &api::Attitude) -> Option<f64> {
    if attitude.basis == "assessment"
        && !frame.judge_voices.contains(&attitude.voice)
        && !frame
            .judge_profiles
            .iter()
            .any(|profile| attitude.voice == format!("{}/judge-{profile}/{profile}", voice()))
    {
        return None;
    }
    lens_view(lens, frame, attitude)
}
/// The lens alone, without the judge gate: a pending draft is shown as it stands (#11).
fn lens_view(lens: &Lens, frame: &Frame, attitude: &api::Attitude) -> Option<f64> {
    if frame.muted_voices.contains(&attitude.voice) {
        return None;
    }
    let voice_filters: Vec<_> = lens
        .voices
        .iter()
        .filter(|v| *v != "people-first")
        .collect();
    let selection = match voice_filters.as_slice() {
        [one] if *one == "people" => attitudes_agg::Selection::People,
        [one] if *one == "agents" => attitudes_agg::Selection::Agents,
        _ => attitudes_agg::Selection::Both,
    };
    if !voice_filters.is_empty()
        && !voice_filters.iter().any(|v| {
            matches!(v.as_str(), "people" | "agents" | "both")
                || *v == &attitude.voice
                || (*v == &attitude.author && attitude.voice == "self")
        })
    {
        return None;
    }
    let basis = match lens.basis.as_str() {
        "opinions" | "opinion" => attitudes_agg::Basis::Opinion,
        "assessments" | "assessment" => attitudes_agg::Basis::Assessment,
        _ => attitudes_agg::Basis::Both,
    };
    let weights = lens
        .weights
        .iter()
        .filter(|weight| {
            attitude.voice == "self"
                || weight.voice != attitude.author
                || weight.voice == attitude.voice
        })
        .map(|w| (w.voice.clone(), w.milli))
        .collect();
    let shared = attitudes_agg::Lens {
        voices: selection,
        basis,
        weights,
        dropped_authors: BTreeSet::new(),
    };
    let input = attitudes_agg::Attitude {
        id: attitude.id.clone(),
        author: attitude.author.clone(),
        voice: attitude.voice.clone(),
        basis: attitude.basis.clone(),
        subject: attitude.subject.clone(),
        subject_type: pair_kind().into(),
        kind: attitude.kind.clone(),
        value: attitude.value.clone(),
    };
    shared.weight(&input).map(|w| f64::from(w) / 1000.0)
}
fn is_people_first(lens: &Lens) -> bool {
    lens.voices.iter().any(|voice| voice == "people-first")
}
fn names_agents(lens: &Lens) -> bool {
    lens.voices
        .iter()
        .any(|voice| voice == "agents" || voice.starts_with("agent:"))
}
fn is_person_statement(attitude: &api::Attitude) -> bool {
    attitude.voice == "self" && !attitude.author.starts_with("agent:")
}
/// Current person pins on included entries that count under the frame's mute and judge gates.
fn pinned_subjects(view: &Snapshot) -> Vec<String> {
    let lens = Lens {
        voices: vec![],
        basis: "both".into(),
        weights: vec![],
    };
    newest(view, pin_kind())
        .into_iter()
        .filter(|(_, attitude)| {
            is_person_statement(attitude)
                && attitude.value == b"in"
                && lens_weight(&lens, &view.frame, attitude).is_some()
        })
        .map(|(subject, _)| subject.clone())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}
/// Distinct mod agent voices on included attitude subjects, regardless of frame filtering.
fn mod_agent_voices(attitudes: &[api::Attitude], subjects: &BTreeSet<String>) -> Vec<String> {
    attitudes
        .iter()
        .filter(|attitude| subjects.contains(&attitude.subject))
        .filter(|attitude| {
            [prefer_kind(), tier_kind(), prior_kind_name(), pin_kind()]
                .contains(&attitude.kind.as_str())
        })
        .filter_map(|attitude| {
            attitude
                .voice
                .starts_with(&format!(
                    "agent:{}/for:",
                    own_identity().expect("identity checked at entry")
                ))
                .then_some(attitude.voice.clone())
        })
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}
/// A pin from an agent reorders only an agent base, preserving its fit among pinned entries.
fn apply_agent_pins(view: &Snapshot, lens: &Lens, lines: &mut [Line]) {
    let pins: BTreeSet<_> = newest(view, pin_kind())
        .into_iter()
        .filter(|(_, attitude)| {
            attitude.voice.starts_with("agent:")
                && attitude.value == b"in"
                && lens_weight(lens, &view.frame, attitude).is_some()
        })
        .map(|(subject, _)| subject.as_str())
        .collect();
    lines.sort_by_key(|line| !pins.contains(line.subject.as_str()));
}
/// A confirmed person's statements are read from lens-filtered C1 preferences.
#[cfg(test)]
fn people_first_ids(view: &Snapshot, base: &[&str]) -> Vec<String> {
    let lens = Lens {
        voices: vec![],
        basis: "both".into(),
        weights: vec![],
    };
    people_first_resolution(view, base, &preferences(view, &lens), &lens).0
}
/// Resolve the lens-filtered person's relations and pins against the agents' base order.
fn people_first_resolution(
    view: &Snapshot,
    base: &[&str],
    prefs: &[(api::Attitude, fit::Vote)],
    lens: &Lens,
) -> (Vec<String>, BTreeSet<String>, BTreeSet<String>) {
    let n = base.len();
    let positions: BTreeMap<_, _> = base.iter().enumerate().map(|(i, id)| (*id, i)).collect();
    let mut pins = BTreeSet::new();
    for (subject, attitude) in newest(view, pin_kind()) {
        if is_person_statement(attitude)
            && attitude.value == b"in"
            && lens_weight(lens, &view.frame, attitude).is_some()
        {
            pins.insert(subject.as_str());
        }
    }
    let mut edges = BTreeSet::new();
    let mut person_edges = BTreeSet::new();
    let mut split = BTreeSet::new();
    for pinned in &pins {
        for id in base {
            if !pins.contains(id) && *pinned != *id {
                edges.insert((positions[pinned], positions[id]));
            }
        }
    }
    for (attitude, _) in prefs.iter().filter(|(a, _)| is_person_statement(a)) {
        let Some((a, b)) = view.pairs.get(&attitude.subject) else {
            continue;
        };
        let (Some(&ai), Some(&bi)) = (positions.get(a.as_str()), positions.get(b.as_str())) else {
            continue;
        };
        let edge = match attitude.value.as_slice() {
            b"a" => (ai, bi),
            b"b" => (bi, ai),
            _ => continue,
        };
        if !(pins.contains(base[edge.1]) && !pins.contains(base[edge.0])) {
            edges.insert(edge);
            person_edges.insert(edge);
        } else {
            split.insert(base[edge.0].to_string());
            split.insert(base[edge.1].to_string());
        }
    }
    // A cycle cannot all be kept. Pin edges take priority; remaining edges are
    // accepted in canonical subject order, independent of attitude arrival.
    let mut accepted = vec![BTreeSet::new(); n];
    let mut winners = vec![0_u32; n];
    let mut violated = Vec::new();
    let mut ordered_edges: Vec<_> = edges.into_iter().collect();
    ordered_edges.sort_by_key(|&(a, b)| (!pins.contains(base[a]), base[a], base[b]));
    for (a, b) in ordered_edges {
        if !reachable(b, a, &accepted) {
            accepted[b].insert(a);
            if a > b && person_edges.contains(&(a, b)) {
                winners[a] += 1;
                violated.push((a, b));
            }
        } else {
            split.insert(base[a].to_string());
            split.insert(base[b].to_string());
        }
    }
    let order = if n <= 16 {
        let size = 1_usize << n;
        let mut cost = vec![u32::MAX; size];
        let mut path = vec![Vec::<usize>::new(); size];
        cost[0] = 0;
        for mask in 0..size {
            if cost[mask] == u32::MAX {
                continue;
            }
            for (i, prerequisites) in accepted.iter().enumerate() {
                if mask & (1 << i) != 0 || prerequisites.iter().any(|p| mask & (1 << p) == 0) {
                    continue;
                }
                let next = mask | 1 << i;
                let added = (0..i).filter(|j| mask & (1 << j) == 0).count() as u32;
                let candidate = cost[mask] + added;
                let mut candidate_path = path[mask].clone();
                candidate_path.push(i);
                if candidate < cost[next]
                    || (candidate == cost[next]
                        && (
                            winner_position_score(&candidate_path, &winners),
                            &candidate_path,
                        ) < (winner_position_score(&path[next], &winners), &path[next]))
                {
                    cost[next] = candidate;
                    path[next] = candidate_path;
                }
            }
        }
        path[size - 1].clone()
    } else {
        let mut remaining: BTreeSet<usize> = (0..n).collect();
        let mut out = Vec::new();
        while let Some(&next) = remaining
            .iter()
            .find(|i| accepted[**i].iter().all(|p| !remaining.contains(p)))
        {
            remaining.remove(&next);
            out.push(next);
        }
        out.extend(remaining);
        min_inversion_order_with_winners(&accepted, out, &winners, &violated)
    };
    let fixed = fixed_places(base, &accepted);
    (
        order.into_iter().map(|i| base[i].to_string()).collect(),
        split,
        fixed,
    )
}
fn fixed_places(base: &[&str], prerequisites: &[BTreeSet<usize>]) -> BTreeSet<String> {
    let mut children = vec![BTreeSet::new(); base.len()];
    for (child, parents) in prerequisites.iter().enumerate() {
        for &parent in parents {
            children[parent].insert(child);
        }
    }
    let mut fixed = BTreeSet::new();
    for start in 0..base.len() {
        let count = |edges: &[BTreeSet<usize>]| {
            let mut seen = BTreeSet::new();
            let mut pending = vec![start];
            while let Some(node) = pending.pop() {
                if seen.insert(node) {
                    pending.extend(edges[node].iter().copied());
                }
            }
            seen.len()
        };
        if count(prerequisites) + count(&children) == base.len() + 1 {
            fixed.insert(base[start].to_string());
        }
    }
    fixed
}
fn winner_position_score(order: &[usize], winners: &[u32]) -> u64 {
    order
        .iter()
        .enumerate()
        .map(|(position, &id)| position as u64 * winners[id] as u64)
        .sum()
}
fn inversion_count(order: &[usize]) -> u32 {
    order
        .iter()
        .enumerate()
        .map(|(i, a)| order[i + 1..].iter().filter(|b| a > *b).count() as u32)
        .sum()
}
#[cfg(test)]
fn min_inversion_order(prerequisites: &[BTreeSet<usize>], incumbent: Vec<usize>) -> Vec<usize> {
    let mut winners = vec![0_u32; prerequisites.len()];
    let mut violated = Vec::new();
    for (child, parents) in prerequisites.iter().enumerate() {
        for &parent in parents {
            if parent > child {
                winners[parent] += 1;
                violated.push((parent, child));
            }
        }
    }
    min_inversion_order_with_winners(prerequisites, incumbent, &winners, &violated)
}
/// A fixed number of candidate and search steps bounds work at each board size.
/// Every returned candidate is a feasible topological order after budget exhaustion.
fn min_inversion_order_with_winners(
    prerequisites: &[BTreeSet<usize>],
    incumbent: Vec<usize>,
    winners: &[u32],
    violated: &[(usize, usize)],
) -> Vec<usize> {
    let n = prerequisites.len();
    let mut remaining: BTreeSet<usize> = (0..n).collect();
    let mut reverse = Vec::with_capacity(n);
    while !remaining.is_empty() {
        let Some(&last) = remaining
            .iter()
            .rev()
            .find(|&&i| remaining.iter().all(|&j| !prerequisites[j].contains(&i)))
        else {
            break;
        };
        remaining.remove(&last);
        reverse.push(last);
    }
    reverse.reverse();
    reverse.extend(remaining);
    let incumbent = if (
        inversion_count(&reverse),
        winner_position_score(&reverse, winners),
        &reverse,
    ) < (
        inversion_count(&incumbent),
        winner_position_score(&incumbent, winners),
        &incumbent,
    ) {
        reverse
    } else {
        incumbent
    };
    // Drag each violated relation's winner above its crossed entry. Repair the
    // resulting priority order topologically so pin and transitive edges hold.
    let mut drag = (0..n).collect::<Vec<_>>();
    let mut violated = violated.to_vec();
    violated.sort_by_key(|&(winner, crossed)| (crossed, winner));
    for (winner, crossed) in violated.iter().copied() {
        let from = drag.iter().position(|&id| id == winner);
        let to = drag.iter().position(|&id| id == crossed);
        if let (Some(from), Some(to)) = (from, to)
            && from > to
        {
            drag.remove(from);
            drag.insert(to, winner);
        }
    }
    let mut priority = vec![n; n];
    for (position, &id) in drag.iter().enumerate() {
        priority[id] = position;
    }
    let mut remaining: BTreeSet<usize> = (0..n).collect();
    let mut drag = Vec::with_capacity(n);
    while let Some(&next) = remaining
        .iter()
        .filter(|&&id| {
            prerequisites[id]
                .iter()
                .all(|parent| !remaining.contains(parent))
        })
        .min_by_key(|&&id| (priority[id], id))
    {
        remaining.remove(&next);
        drag.push(next);
    }
    drag.extend(remaining);
    let mut best = if (
        inversion_count(&drag),
        winner_position_score(&drag, winners),
        &drag,
    ) < (
        inversion_count(&incumbent),
        winner_position_score(&incumbent, winners),
        &incumbent,
    ) {
        drag.clone()
    } else {
        incumbent
    };
    let mut steps = 0_u32;
    // A drag can leave its crossed entry beside the winner far down the
    // board. Moving that pair together can preserve inversion cost while
    // restoring both to the crossed entry's original neighbourhood.
    for &(winner, crossed) in &violated {
        if steps >= 256 {
            break;
        }
        steps += 1;
        let Some(from) = best.iter().position(|&id| id == winner) else {
            continue;
        };
        if best.get(from + 1) != Some(&crossed) {
            continue;
        }
        let mut candidate = best.clone();
        candidate.drain(from..from + 2);
        let to = crossed.min(candidate.len());
        candidate.splice(to..to, [winner, crossed]);
        let mut positions = vec![0; n];
        for (position, &id) in candidate.iter().enumerate() {
            positions[id] = position;
        }
        if prerequisites.iter().enumerate().any(|(child, parents)| {
            parents
                .iter()
                .any(|parent| positions[*parent] >= positions[child])
        }) {
            continue;
        }
        if (
            inversion_count(&candidate),
            winner_position_score(&candidate, winners),
            &candidate,
        ) < (
            inversion_count(&best),
            winner_position_score(&best, winners),
            &best,
        ) {
            best = candidate;
        }
    }
    // The insertion walk tries `from` in index order, so on large boards it
    // reaches only entries near the top. Block moves above also reach later
    // crossed entries within the same 256-step candidate budget.
    let mut improved = true;
    while improved && steps < 256 {
        improved = false;
        let mut next = drag.clone();
        for from in 0..n {
            for to in 0..n {
                if steps >= 256 {
                    break;
                }
                steps += 1;
                if from == to {
                    continue;
                }
                let mut candidate = drag.clone();
                let entry = candidate.remove(from);
                candidate.insert(to, entry);
                let mut candidate_positions = vec![0; n];
                for (position, &id) in candidate.iter().enumerate() {
                    candidate_positions[id] = position;
                }
                if prerequisites.iter().enumerate().any(|(child, parents)| {
                    parents
                        .iter()
                        .any(|parent| candidate_positions[*parent] >= candidate_positions[child])
                }) {
                    continue;
                }
                if (
                    inversion_count(&candidate),
                    winner_position_score(&candidate, winners),
                    &candidate,
                ) < (
                    inversion_count(&next),
                    winner_position_score(&next, winners),
                    &next,
                ) && inversion_count(&candidate) < inversion_count(&drag)
                {
                    next = candidate;
                    improved = true;
                }
            }
            if improved || steps >= 256 {
                break;
            }
        }
        if improved {
            drag = next;
        }
    }
    if (
        inversion_count(&drag),
        winner_position_score(&drag, winners),
        &drag,
    ) < (
        inversion_count(&best),
        winner_position_score(&best, winners),
        &best,
    ) {
        best = drag;
    }
    struct Search<'a> {
        required: &'a [BTreeSet<usize>],
        winners: &'a [u32],
        best: Vec<usize>,
        best_cost: u32,
        steps: u32,
    }
    impl Search<'_> {
        fn walk(&mut self, placed: &mut [bool], cost: u32, path: &mut Vec<usize>) {
            const STEP_BUDGET: u32 = 768;
            if self.steps >= STEP_BUDGET || cost > self.best_cost {
                return;
            }
            self.steps += 1;
            if path.len() == placed.len() {
                if (cost, winner_position_score(path, self.winners), &*path)
                    < (
                        self.best_cost,
                        winner_position_score(&self.best, self.winners),
                        &self.best,
                    )
                {
                    self.best_cost = cost;
                    self.best = path.clone();
                }
                return;
            }
            for i in 0..placed.len() {
                if placed[i] || self.required[i].iter().any(|&parent| !placed[parent]) {
                    continue;
                }
                let added = (0..i).filter(|&j| !placed[j]).count() as u32;
                if cost + added > self.best_cost {
                    continue;
                }
                placed[i] = true;
                path.push(i);
                self.walk(placed, cost + added, path);
                path.pop();
                placed[i] = false;
                if self.steps >= STEP_BUDGET {
                    break;
                }
            }
        }
    }
    let mut search = Search {
        required: prerequisites,
        winners,
        best_cost: inversion_count(&best),
        best,
        steps: 0,
    };
    search.walk(&mut vec![false; n], 0, &mut Vec::with_capacity(n));
    search.best
}
fn reachable(from: usize, target: usize, prerequisites: &[BTreeSet<usize>]) -> bool {
    let mut seen = BTreeSet::new();
    let mut pending = vec![target];
    while let Some(i) = pending.pop() {
        if i == from {
            return true;
        }
        if seen.insert(i) {
            pending.extend(prerequisites[i].iter().copied());
        }
    }
    false
}
fn preferences(snapshot: &Snapshot, lens: &Lens) -> Vec<(api::Attitude, fit::Vote)> {
    let active: BTreeSet<_> = snapshot
        .entries
        .iter()
        .map(|(id, _, _)| id.as_str())
        .collect();
    snapshot
        .attitudes
        .iter()
        .filter_map(|attitude| {
            if attitude.kind != prefer_kind() {
                return None;
            }
            let weight = lens_weight(lens, &snapshot.frame, attitude)?;
            let (a, b) = snapshot.pairs.get(&attitude.subject)?;
            if !active.contains(a.as_str()) || !active.contains(b.as_str()) {
                return None;
            }
            let choice = String::from_utf8(attitude.value.clone()).ok()?;
            if !matches!(choice.as_str(), "a" | "b" | "equal") {
                return None;
            }
            Some((
                attitude.clone(),
                fit::Vote {
                    a: a.clone(),
                    b: b.clone(),
                    choice,
                    weight,
                },
            ))
        })
        .collect()
}
/// One entry's counted prior in [0, 1], with its label and source.
#[derive(Clone, Debug, Default)]
struct PriorInfo {
    value: f64,
    label: String,
    source: String,
}
/// The prior the frame chose, per entry subject, and every counted tier per voice.
#[derive(Debug, Default)]
struct Priors {
    values: BTreeMap<String, PriorInfo>,
    tiers: BTreeMap<String, Vec<(String, String)>>,
}
/// The newest attitude of `kind` per author, voice and included entry, with its entry's subject.
fn newest<'a>(view: &'a Snapshot, kind: &str) -> Vec<(&'a String, &'a api::Attitude)> {
    let mut latest = BTreeMap::<(&str, &str, &str), &api::Attitude>::new();
    for attitude in view.attitudes.iter().filter(|a| a.kind == kind) {
        let key = (
            attitude.author.as_str(),
            attitude.voice.as_str(),
            attitude.subject.as_str(),
        );
        if latest.get(&key).is_none_or(|old| old.seq < attitude.seq) {
            latest.insert(key, attitude);
        }
    }
    latest
        .into_values()
        .filter_map(|attitude| {
            let subject = view.entry_ids.get(&attitude.subject)?;
            view.entries
                .iter()
                .any(|(id, _, _)| id == subject)
                .then_some((subject, attitude))
        })
        .collect()
}
/// TECHNICAL 4: the lens-weighted mean tier / 6, or the lens-weighted mean stated per-mille / 1000.
fn priors(view: &Snapshot, lens: &Lens) -> Priors {
    let mut out = Priors::default();
    let mut sums = BTreeMap::<String, (f64, f64)>::new();
    match view.prior.as_str() {
        "tiers" => {
            for (subject, attitude) in newest(view, tier_kind()) {
                let Some(weight) = lens_weight(lens, &view.frame, attitude) else {
                    continue;
                };
                let Some(tier) = std::str::from_utf8(&attitude.value)
                    .ok()
                    .and_then(fuse::tier_value)
                else {
                    continue;
                };
                let sum = sums.entry(subject.clone()).or_default();
                sum.0 += weight * f64::from(tier);
                sum.1 += weight;
                out.tiers.entry(subject.clone()).or_default().push((
                    attitude.voice.clone(),
                    fuse::tier_letter(f64::from(tier)).into(),
                ));
            }
            for (subject, (total, weights)) in sums {
                let mean = total / weights;
                out.values.insert(
                    subject,
                    PriorInfo {
                        value: mean / 6.0,
                        label: fuse::tier_letter(mean).into(),
                        source: "tiers".into(),
                    },
                );
            }
        }
        "stated" => {
            let mut newest_seq = BTreeMap::<String, u64>::new();
            let current: Vec<_> = newest(view, prior_kind_name())
                .into_iter()
                .filter(|(_, attitude)| attitude.author == "self")
                .filter(|(_, attitude)| lens_weight(lens, &view.frame, attitude).is_some())
                .collect();
            let own: BTreeSet<_> = current
                .iter()
                .filter(|(_, attitude)| is_person_statement(attitude))
                .map(|(subject, _)| *subject)
                .collect();
            for (subject, attitude) in current {
                if is_people_first(lens) && own.contains(subject) && !is_person_statement(attitude)
                {
                    continue;
                }
                let Some(weight) = lens_weight(lens, &view.frame, attitude) else {
                    continue;
                };
                let Some((per_mille, label, source)) = parse_prior(&attitude.value) else {
                    continue;
                };
                let sum = sums.entry(subject.clone()).or_default();
                sum.0 += weight * f64::from(per_mille) / 1000.0;
                sum.1 += weight;
                let info = out.values.entry(subject.clone()).or_default();
                if newest_seq
                    .get(subject)
                    .is_none_or(|seq| *seq < attitude.seq)
                {
                    newest_seq.insert(subject.clone(), attitude.seq);
                    info.label = label;
                    info.source = source.unwrap_or_else(|| attitude.prov.source.clone());
                }
            }
            for (subject, (total, weights)) in sums {
                if let Some(info) = out.values.get_mut(&subject) {
                    info.value = total / weights;
                }
            }
        }
        _ => {}
    }
    out
}
/// A stated prior's value: per-mille, label, and the source it names (C1 rewrites a confirmed
/// draft's provenance source, so the value carries it; TECHNICAL 9).
fn parse_prior(value: &[u8]) -> Option<(u32, String, Option<String>)> {
    let parsed: Value = serde_json::from_slice(value).ok()?;
    let per_mille = u32::try_from(parsed["per_mille"].as_u64()?).ok()?;
    (per_mille <= 1000).then(|| {
        (
            per_mille,
            parsed["label"].as_str().unwrap_or("").into(),
            parsed["source"].as_str().map(str::to_string),
        )
    })
}
/// Orders subject ids by their prefix, then their number, so `:3` comes before `:12`.
fn by_id(a: &str, b: &str) -> std::cmp::Ordering {
    let key = |id: &str| {
        let (head, tail) = id.rsplit_once(':').unwrap_or(("", id));
        (head.to_string(), tail.parse::<u64>().ok(), id.to_string())
    };
    key(a).cmp(&key(b))
}
fn milli(value: f64) -> u32 {
    (value * 1000.0).round() as u32
}
/// One entry of the fused order (TECHNICAL 4) before it becomes a `row` or a `standing`.
struct Line {
    subject: String,
    title: String,
    fused: Option<f64>,
    strength: Option<f64>,
    prior: Option<PriorInfo>,
    comparisons: u32,
    split: bool,
    band: Option<(f64, f64)>,
    certainty: String,
    places: Vec<AuthorPlace>,
}
/// The fused order, with certainty for the first `k` (0: the frame's top-k).
fn lines(
    snapshot: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    k: u32,
) -> Vec<Line> {
    let votes: Vec<_> = prefs.iter().map(|(_, vote)| vote.clone()).collect();
    let strengths = fit::fit(&votes);
    let mut own = BTreeMap::<String, Vec<fit::Vote>>::new();
    let mut by_voice = BTreeMap::<String, Vec<fit::Vote>>::new();
    for (attitude, vote) in prefs {
        own.entry(format!("{}:{}", attitude.author, attitude.voice))
            .or_default()
            .push(vote.clone());
        by_voice
            .entry(attitude.voice.clone())
            .or_default()
            .push(vote.clone());
    }
    let own_fits: Vec<_> = own.values().map(|votes| fit::fit(votes)).collect();
    let voice_places: BTreeMap<String, BTreeMap<String, u32>> = by_voice
        .into_iter()
        .map(|(voice, votes)| {
            let mut order: Vec<_> = fit::fit(&votes).into_iter().collect();
            order.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
            let places = order
                .into_iter()
                .enumerate()
                .map(|(place, (subject, _))| (subject, place as u32 + 1))
                .collect();
            (voice, places)
        })
        .collect();
    let mut out = Vec::new();
    for (subject, title, _) in &snapshot.entries {
        let strength = strengths.get(subject).copied();
        let comparisons = votes
            .iter()
            .filter(|vote| &vote.a == subject || &vote.b == subject)
            .count() as u32;
        let own_scores: Vec<f64> = own_fits
            .iter()
            .filter_map(|fitted| {
                fitted
                    .get(subject)
                    .map(|s| fit::own_score(*s) as f64 / 1000.0)
            })
            .collect();
        let split = if own_scores.len() < 2 {
            false
        } else {
            let mean = own_scores.iter().sum::<f64>() / own_scores.len() as f64;
            (own_scores
                .iter()
                .map(|score| (score - mean).powi(2))
                .sum::<f64>()
                / (own_scores.len() - 1) as f64)
                .sqrt()
                >= 2.0
        };
        let prior = priors.values.get(subject).cloned();
        let fused = fuse::fused(prior.as_ref().map(|p| p.value), strength.map(fuse::pref));
        let band = fused.map(|point| {
            let pref_band = fit::interval(strength.unwrap_or(1.0), &strengths, &votes, subject);
            fuse::band(prior.as_ref().map(|p| p.value), pref_band, point)
        });
        let tiers = priors.tiers.get(subject);
        let mut voices: BTreeSet<&String> = voice_places
            .iter()
            .filter(|(_, places)| places.contains_key(subject))
            .map(|(voice, _)| voice)
            .collect();
        voices.extend(tiers.into_iter().flatten().map(|(voice, _)| voice));
        let places = voices
            .into_iter()
            .map(|voice| AuthorPlace {
                voice: voice.clone(),
                place: voice_places
                    .get(voice)
                    .and_then(|places| places.get(subject))
                    .copied()
                    .unwrap_or(0),
                tier: tiers
                    .into_iter()
                    .flatten()
                    .find(|(v, _)| v == voice)
                    .map(|(_, tier)| tier.clone())
                    .unwrap_or_default(),
            })
            .collect();
        out.push(Line {
            subject: subject.clone(),
            title: title.clone(),
            fused,
            strength,
            prior,
            comparisons,
            split,
            band,
            certainty: String::new(),
            places,
        });
    }
    out.sort_by(|a, b| {
        b.fused
            .map(milli)
            .cmp(&a.fused.map(milli))
            .then(b.comparisons.cmp(&a.comparisons))
            .then_with(|| by_id(&a.subject, &b.subject))
    });
    let limit = if k == 0 {
        snapshot.frame.top_k.max(1)
    } else {
        k
    } as usize;
    let limit = limit.min(out.len());
    let unknown_outside = out.iter().skip(limit).any(|line| line.band.is_none());
    let high_outside = out
        .iter()
        .skip(limit)
        .filter_map(|line| line.band.map(|band| band.1))
        .fold(0.0, f64::max);
    // Only a placed entry (a preference or a prior, F-ORD-1) is sure or likely.
    for line in out
        .iter_mut()
        .take(limit)
        .filter(|line| line.fused.is_some())
    {
        let sure = !unknown_outside && line.band.is_some_and(|band| band.0 > high_outside);
        line.certainty = if sure { "sure" } else { "likely" }.into();
    }
    out
}
fn lens_lines(
    snapshot: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    k: u32,
    lens: &Lens,
) -> Vec<Line> {
    if !is_people_first(lens) {
        let mut out = lines(snapshot, prefs, priors, k);
        if names_agents(lens) {
            apply_agent_pins(snapshot, lens, &mut out);
        }
        return out;
    }
    let agent_prefs: Vec<_> = prefs
        .iter()
        .filter(|(attitude, _)| attitude.voice.starts_with("agent:"))
        .cloned()
        .collect();
    let mut out = lines(snapshot, &agent_prefs, priors, k);
    apply_agent_pins(snapshot, lens, &mut out);
    let details: BTreeMap<_, _> = lines(snapshot, prefs, priors, k)
        .into_iter()
        .map(|line| (line.subject, (line.places, line.split, line.comparisons)))
        .collect();
    for line in &mut out {
        if let Some((places, split, comparisons)) = details.get(&line.subject) {
            line.places = places.clone();
            line.split = *split;
            line.comparisons = *comparisons;
        }
    }
    let base: Vec<_> = out.iter().map(|line| line.subject.clone()).collect();
    let base_refs: Vec<_> = base.iter().map(String::as_str).collect();
    let (ids, conflicts, fixed_places) = people_first_resolution(snapshot, &base_refs, prefs, lens);
    let pinned: BTreeSet<_> = newest(snapshot, pin_kind())
        .into_iter()
        .filter(|(_, a)| {
            is_person_statement(a)
                && a.value == b"in"
                && lens_weight(lens, &snapshot.frame, a).is_some()
        })
        .map(|(subject, _)| subject.as_str())
        .collect();
    let mut by_subject: BTreeMap<_, _> = out
        .drain(..)
        .map(|line| (line.subject.clone(), line))
        .collect();
    for id in ids {
        if let Some(mut line) = by_subject.remove(&id) {
            line.split |= conflicts.contains(&id);
            out.push(line);
        }
    }
    let limit = if k == 0 {
        snapshot.frame.top_k.max(1)
    } else {
        k
    } as usize;
    let unknown_outside = out.iter().skip(limit).any(|line| line.band.is_none());
    let high_outside = out
        .iter()
        .skip(limit)
        .filter_map(|line| line.band.map(|band| band.1))
        .fold(0.0, f64::max);
    for (place, line) in out.iter_mut().enumerate() {
        let fixed = pinned.contains(line.subject.as_str()) || fixed_places.contains(&line.subject);
        line.certainty = if fixed {
            "sure".into()
        } else if place >= limit || line.fused.is_none() {
            String::new()
        } else if !unknown_outside && line.band.is_some_and(|band| band.0 > high_outside) {
            "sure".into()
        } else {
            "likely".into()
        };
    }
    out
}
fn row(line: Line) -> Row {
    Row {
        subject: line.subject,
        title: line.title,
        strength_milli: line.strength.map_or(0, milli),
        score_milli: line.fused.map_or(0, milli),
        comparisons: line.comparisons,
        split: line.split,
        certainty: line.certainty,
    }
}
fn own_rows(view: &Snapshot, lens: &Lens, author: &str) -> Vec<OwnRow> {
    let votes: Vec<_> = preferences(view, lens)
        .into_iter()
        .filter(|(attitude, _)| author_matches(attitude, author))
        .map(|(_, vote)| vote)
        .collect();
    let fitted = fit::fit(&votes);
    let mut order: Vec<_> = fitted.into_iter().collect();
    order.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
    order
        .into_iter()
        .enumerate()
        .map(|(place, (subject, strength))| OwnRow {
            subject,
            place: place as u32 + 1,
            own_score_milli: fit::own_score(strength),
        })
        .collect()
}

#[cfg(test)]
fn rows(snapshot: &Snapshot, prefs: &[(api::Attitude, fit::Vote)], priors: &Priors) -> Vec<Row> {
    lines(snapshot, prefs, priors, 0)
        .into_iter()
        .filter(|line| line.fused.is_some())
        .map(|line| Row {
            certainty: "likely".into(),
            ..row(line)
        })
        .collect()
}
#[cfg(test)]
fn top_rows(
    snapshot: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    k: u32,
) -> Vec<Row> {
    let mut out = lines(snapshot, prefs, priors, k);
    let limit = if k == 0 {
        snapshot.frame.top_k.max(1)
    } else {
        k
    } as usize;
    out.truncate(limit);
    out.into_iter()
        .filter(|line| line.fused.is_some())
        .map(row)
        .collect()
}
/// Questions for the participant when the agents' 2σ bands reverse a current statement.
fn review_questions(
    view: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    lens: &Lens,
) -> Vec<(String, String, &'static str)> {
    let agent_prefs: Vec<_> = prefs
        .iter()
        .filter(|(attitude, _)| attitude.voice.starts_with("agent:"))
        .cloned()
        .collect();
    let agent_lines = lines(view, &agent_prefs, priors, 1);
    let bands: BTreeMap<_, _> = agent_lines
        .into_iter()
        .filter_map(|line| {
            line.strength?;
            Some((line.subject, line.band?))
        })
        .collect();
    let contradicts = |winner: &str, loser: &str| {
        let (against, total) = agent_prefs
            .iter()
            .filter(|(_, vote)| {
                (vote.a == winner && vote.b == loser) || (vote.a == loser && vote.b == winner)
            })
            .fold((0.0, 0.0), |(against, total), (_, vote)| {
                let win = (vote.a == loser && vote.choice == "a")
                    || (vote.b == loser && vote.choice == "b");
                let share = if vote.choice == "equal" {
                    0.5
                } else if win {
                    1.0
                } else {
                    0.0
                };
                (against + vote.weight * share, total + vote.weight)
            });
        let wilson_low = if total > 0.0 {
            let p = against / total;
            (p + 2.0 / total - 2.0 * (p * (1.0 - p) / total + 1.0 / (total * total)).sqrt())
                / (1.0 + 4.0 / total)
        } else {
            0.0
        };
        wilson_low > 0.5
            || bands
                .get(loser)
                .zip(bands.get(winner))
                .is_some_and(|(l, w)| l.0 > w.1)
    };
    let mut questions = BTreeSet::new();
    for (attitude, _) in prefs
        .iter()
        .filter(|(a, _)| a.author == "self" && a.voice == "self")
    {
        let Some((a, b)) = view.pairs.get(&attitude.subject) else {
            continue;
        };
        let (winner, loser) = match attitude.value.as_slice() {
            b"a" => (a, b),
            b"b" => (b, a),
            _ => continue,
        };
        if contradicts(winner, loser) {
            questions.insert((a.clone(), b.clone(), "relation"));
        }
    }
    let pins: BTreeSet<_> = newest(view, pin_kind())
        .into_iter()
        .filter(|(_, a)| {
            a.author == "self"
                && a.voice == "self"
                && a.value == b"in"
                && lens_weight(lens, &view.frame, a).is_some()
        })
        .map(|(subject, _)| subject.clone())
        .collect();
    for pinned in &pins {
        for (other, _, _) in &view.entries {
            if !pins.contains(other) && contradicts(pinned, other) {
                let pair = if pinned < other {
                    (pinned.clone(), other.clone())
                } else {
                    (other.clone(), pinned.clone())
                };
                questions.insert((pair.0, pair.1, "pin"));
            }
        }
    }
    questions.into_iter().collect()
}
fn standing(line: Line) -> Standing {
    Standing {
        tier_label: line.fused.map(fuse::label).unwrap_or_default().into(),
        fused_milli: line.fused.map(milli),
        strength_milli: line.strength.map(milli),
        prior_milli: line.prior.as_ref().map(|p| milli(p.value)),
        prior_label: line
            .prior
            .as_ref()
            .map(|p| p.label.clone())
            .unwrap_or_default(),
        prior_source: line.prior.map(|p| p.source).unwrap_or_default(),
        low_milli: line.band.map_or(0, |band| milli(band.0)),
        high_milli: line.band.map_or(0, |band| milli(band.1)),
        subject: line.subject,
        title: line.title,
        comparisons: line.comparisons,
        split: line.split,
        certainty: line.certainty,
        places: line.places,
    }
}
#[cfg(test)]
fn worklist(
    view: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    taker: &str,
    draft_pairs: &BTreeSet<(String, String)>,
    count: u32,
) -> Vec<(u32, String, String, bool)> {
    worklist_excluding(
        view,
        prefs,
        priors,
        taker,
        draft_pairs,
        count,
        &BTreeSet::new(),
    )
}
fn worklist_excluding(
    view: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    priors: &Priors,
    taker: &str,
    draft_pairs: &BTreeSet<(String, String)>,
    count: u32,
    excluded: &BTreeSet<String>,
) -> Vec<(u32, String, String, bool)> {
    let entries = &view.entries;
    let mut comparisons = BTreeMap::<String, u32>::new();
    let mut judged = BTreeSet::<(String, String)>::new();
    let mut all_votes = Vec::new();
    for (attitude, vote) in prefs {
        all_votes.push(vote.clone());
        if author_matches(attitude, taker) {
            *comparisons.entry(vote.a.clone()).or_default() += 1;
            *comparisons.entry(vote.b.clone()).or_default() += 1;
            judged.insert((vote.a.clone(), vote.b.clone()));
        }
    }
    for (a, b) in draft_pairs {
        if judged.insert((a.clone(), b.clone())) {
            *comparisons.entry(a.clone()).or_default() += 1;
            *comparisons.entry(b.clone()).or_default() += 1;
        }
    }
    // One pooled fit: the fused order gives the strengths, the top and the boundary.
    let ordered: Vec<Line> = lines(view, prefs, priors, 0)
        .into_iter()
        .filter(|line| line.fused.is_some() && !excluded.contains(&line.subject))
        .collect();
    let strengths: BTreeMap<&str, f64> = ordered
        .iter()
        .filter_map(|line| Some((line.subject.as_str(), line.strength?)))
        .collect();
    let boundary = usize::try_from(view.frame.top_k.max(1)).unwrap_or(usize::MAX);
    let likely: BTreeSet<&str> = ordered
        .iter()
        .take(boundary)
        .filter(|line| line.certainty != "sure")
        .map(|line| line.subject.as_str())
        .collect();
    let neighbours: BTreeSet<&str> = ordered
        .iter()
        .skip(boundary.saturating_sub(1))
        .take(2)
        .map(|line| line.subject.as_str())
        .collect();
    let cover_phase = entries
        .iter()
        .any(|(id, _, _)| !excluded.contains(id) && comparisons.get(id).copied().unwrap_or(0) < 2);
    let mut candidates = Vec::new();
    for i in 0..entries.len() {
        for j in i + 1..entries.len() {
            let a = &entries[i].0;
            let b = &entries[j].0;
            if excluded.contains(a) || excluded.contains(b) {
                continue;
            }
            if judged.contains(&(a.clone(), b.clone())) {
                continue;
            }
            let ca = *comparisons.get(a).unwrap_or(&0);
            let cb = *comparisons.get(b).unwrap_or(&0);
            let cover = ca < 2 || cb < 2;
            if cover_phase && !cover {
                continue;
            }
            if !cover_phase
                && ![a, b]
                    .iter()
                    .any(|id| likely.contains(id.as_str()) || neighbours.contains(id.as_str()))
            {
                continue;
            }
            let pair_games = all_votes
                .iter()
                .filter(|vote| &vote.a == a && &vote.b == b)
                .map(|vote| vote.weight)
                .sum::<f64>();
            let priority = if cover_phase {
                10_000_u32.saturating_sub(ca + cb)
            } else {
                let sa = strengths.get(a.as_str()).copied().unwrap_or(1.0);
                let sb = strengths.get(b.as_str()).copied().unwrap_or(1.0);
                let p = sa / (sa + sb);
                (1000.0 * 4.0 * p * (1.0 - p) / (1.0 + pair_games)).round() as u32
            };
            let tie = tie_hash(taker, &format!("{a}|{b}"));
            candidates.push((std::cmp::Reverse(priority), tie, a.clone(), b.clone()));
        }
    }
    candidates.sort();
    candidates
        .into_iter()
        .take(count.min(100) as usize)
        .map(|(priority, _, a, b)| (priority.0, a, b, cover_phase))
        .collect()
}
struct PairOffer {
    a: String,
    b: String,
    need: &'static str,
    reason: &'static str,
    priority: u32,
}
/// Plan review questions and ordinary work together, before creating pair subjects.
fn planned_pairs(
    view: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    lens: &Lens,
    taker: &str,
    drafts: &BTreeSet<(String, String)>,
    count: u32,
    excluded: &BTreeSet<String>,
) -> Vec<PairOffer> {
    let counted = priors(view, lens);
    let limit = count.min(100) as usize;
    let mut out = Vec::new();
    let mut offered = BTreeSet::new();
    if taker == "self" && is_people_first(lens) {
        for (a, b, reason) in review_questions(view, prefs, &counted, lens) {
            if excluded.contains(&a) || excluded.contains(&b) {
                continue;
            }
            if out.len() >= limit {
                break;
            }
            out.push(PairOffer {
                a: a.clone(),
                b: b.clone(),
                need: "review",
                reason,
                priority: 10_001,
            });
            offered.insert((a, b));
        }
    }
    for (priority, a, b, cover) in
        worklist_excluding(view, prefs, &counted, taker, drafts, count, excluded)
    {
        if out.len() >= limit {
            break;
        }
        if offered.contains(&(a.clone(), b.clone())) {
            continue;
        }
        out.push(PairOffer {
            a,
            b,
            need: if cover { "cover" } else { "compare" },
            reason: if cover {
                "two comparisons per entry"
            } else {
                "top boundary"
            },
            priority,
        });
    }
    out
}
fn author_matches(attitude: &api::Attitude, taker: &str) -> bool {
    if taker == "self" {
        (attitude.author == "self" && attitude.voice == "self") || attitude.voice == voice()
    } else {
        attitude.voice == taker
    }
}
fn validate_lens(lens: &Lens) -> Result<(), String> {
    // `prefer` takes the singular basis; a lens takes either form (#13).
    if matches!(
        lens.basis.as_str(),
        "both" | "opinions" | "assessments" | "opinion" | "assessment"
    ) {
        Ok(())
    } else {
        Err("invalid_lens_basis".into())
    }
}
fn tie_hash(taker: &str, item: &str) -> u64 {
    taker
        .bytes()
        .chain(item.bytes())
        .fold(14_695_981_039_346_656_037_u64, |hash, byte| {
            (hash ^ u64::from(byte)).wrapping_mul(1_099_511_628_211)
        })
}
/// A caller chooses state or draft, never a voice; only the page may ask for state (TECHNICAL 6).
fn check_mode(mode: &str) -> Result<(), String> {
    if !matches!(mode, "state" | "draft") {
        return Err("invalid_mode".into());
    }
    if caller::who().unwrap_or_default() != "page" && mode == "state" {
        return Err("external_voice_unavailable".into());
    }
    Ok(())
}
/// A personal `self` read is reserved for the page or an agent toolset the person
/// authorized; a mod-to-mod C3 caller cannot claim the person's review queue.
fn authorize_self_read(target: &str, who: &str) -> Result<(), String> {
    if target == "self"
        && who != "page"
        && !(who.starts_with("agent:") && who.len() > "agent:".len())
    {
        return Err("self_read_unavailable".into());
    }
    Ok(())
}
/// The `ranking.entry` subject of an included entry.
async fn included_entry(ranking: &str, space: &str, subject: &str) -> Result<String, String> {
    let entry = entry_id(&local(), ranking, subject).ok_or("entry_missing")?;
    let marks = api::current(
        space,
        &[include_kind().into()],
        Some(std::slice::from_ref(&entry)),
    )
    .await?;
    if included(&marks, &entry) {
        Ok(entry)
    } else {
        Err("entry_missing".into())
    }
}

/// Every attitude subject belonging to one ranking, shared by events and MCP polling.
fn sidebar_subjects(index: &Value, ranking: &str) -> BTreeSet<String> {
    let mut subjects = BTreeSet::from([ranking.to_string()]);
    subjects.extend(
        index["entries"][ranking]
            .as_object()
            .into_iter()
            .flat_map(|entries| entries.values())
            .filter_map(|entry| entry.as_str().or_else(|| entry["id"].as_str()))
            .map(str::to_string),
    );
    subjects
}
fn ranking_subjects(index: &Value, ranking: &str) -> BTreeSet<String> {
    let mut subjects = sidebar_subjects(index, ranking);
    subjects.extend(
        index["pairs"][ranking]
            .as_object()
            .into_iter()
            .flat_map(|pairs| pairs.values())
            .filter_map(Value::as_str)
            .map(str::to_string),
    );
    subjects
}

/// The `order-version` mark: the seqs of the attitudes on a ranking's subjects, which hold its
/// frame, membership, preferences, and the confirmed tiers or stated priors of the chosen kind.
fn ranking_mark(attitudes: &[api::Attitude], subjects: &BTreeSet<String>) -> u64 {
    order_mark(
        attitudes
            .iter()
            .filter(|attitude| subjects.contains(&attitude.subject))
            .map(|attitude| attitude.seq),
    )
}
/// A mark of a set of attitude seqs: C1's `current` promises no order (#14).
fn order_mark(seqs: impl Iterator<Item = u64>) -> u64 {
    seqs.collect::<BTreeSet<_>>()
        .into_iter()
        .fold(14_695_981_039_346_656_037_u64, |hash, seq| {
            (hash ^ seq).wrapping_mul(1_099_511_628_211)
        })
}
/// Subjects needed by a selected board and, optionally, its sibling sidebar rows.
fn page_view_subjects(
    index: &Value,
    ranking: &str,
    space: &str,
    include_sidebar: bool,
) -> BTreeSet<String> {
    let mut subjects = ranking_subjects(index, ranking);
    if include_sidebar && let Some(rankings) = index["rankings"].as_object() {
        for (id, _) in rankings
            .iter()
            .filter(|(id, info)| info["space"] == space && id.as_str() != ranking)
        {
            subjects.extend(sidebar_subjects(index, id));
        }
    }
    subjects
}
/// Everything the page can show from one space, encoded before hashing so the
/// mark is stable across C1 result order and exact as text in JavaScript.
fn page_view_mark(
    index: &Value,
    ranking: &str,
    space: &str,
    current: &[api::Attitude],
    drafts: &[api::Attitude],
    unreadable: &[String],
) -> Result<String, String> {
    let subjects = page_view_subjects(index, ranking, space, true);
    let selected_subjects = page_view_subjects(index, ranking, space, false);
    let mut sidebar = Vec::new();
    if let Some(rankings) = index["rankings"].as_object() {
        for (id, info) in rankings.iter().filter(|(_, info)| info["space"] == space) {
            if id == ranking {
                sidebar.push(json!([id, info, index["entries"][id], index["pairs"][id]]));
                continue;
            }
            let view = match snapshot_from(index, id, current) {
                Ok(view) => view,
                Err(code) if code == "frame_missing" && info["demo"] == true => continue,
                Err(code) => return Err(code),
            };
            if !view.frame.archived {
                sidebar.push(json!([
                    id,
                    frame_json(&view.frame, "none"),
                    view.entries.len()
                ]));
            }
        }
    }
    let mut attitudes: Vec<Value> = current
        .iter()
        .chain(drafts)
        .filter(|row| subjects.contains(&row.subject))
        .map(|row| {
            json!([
                row.id,
                row.subject,
                row.kind,
                row.author,
                row.voice,
                row.value,
                row.basis,
                row.state,
                row.seq,
                row.prov.source
            ])
        })
        .collect();
    attitudes.sort_by_key(Value::to_string);
    let selected = json!([
        index["rankings"][ranking],
        index["entries"][ranking],
        index["pairs"][ranking]
    ]);
    let selected_attitudes: Vec<&Value> = attitudes
        .iter()
        .filter(|row| {
            row[1]
                .as_str()
                .is_some_and(|subject| selected_subjects.contains(subject))
        })
        .collect();
    let hash = |value: Value| -> Result<u64, String> {
        let encoded = serde_json::to_vec(&value).map_err(|_| "encode_error")?;
        Ok(encoded
            .iter()
            .fold(14_695_981_039_346_656_037_u64, |hash, byte| {
                (hash ^ u64::from(*byte)).wrapping_mul(1_099_511_628_211)
            }))
    };
    let whole = hash(json!([sidebar, attitudes, unreadable]))?;
    let board = hash(json!([selected, selected_attitudes, unreadable]))?;
    Ok(format!("{whole:016x}:{board:016x}"))
}
/// Governing a ranking is the page's, or the opener's: the mod or agent that opened it (F-API-1).
fn require_governor(ranking: &str) -> Result<(), String> {
    governs(
        &local()["rankings"][ranking],
        &caller::who().unwrap_or_default(),
        &caller::identity().unwrap_or_default(),
    )
}
/// The governing check on one ranking's index record: a ranking not in the index is missing, for
/// every caller, before anyone is refused (#27).
fn governs(info: &Value, who: &str, identity: &str) -> Result<(), String> {
    if info.is_null() {
        Err("ranking_missing".into())
    } else if may_govern(who, identity, opener(info)) {
        Ok(())
    } else {
        Err("creator_page_only".into())
    }
}
/// Who opened a ranking; an entry stored before S276 names its opener as `creator`.
fn opener(info: &Value) -> Option<&str> {
    info["opener"].as_str().or_else(|| info["creator"].as_str())
}
fn may_govern(who: &str, identity: &str, opener: Option<&str>) -> bool {
    who == "page" || opener.is_some_and(|opener| opener != "page" && opener == identity)
}
/// A frame as stored and read back, so a caller's frame compares with a stored one.
fn normalized(frame: &Frame) -> Value {
    frame_json(&frame_from(&frame_json(frame, "none")), "none")
}
/// The open ranking that `open-ranking` returns again: same space, opener and frame (D5).
fn reopened<'a>(
    index: &'a Value,
    space: &str,
    identity: &str,
    frame: &Value,
    stored: &BTreeMap<String, Value>,
) -> Option<&'a str> {
    index["rankings"]
        .as_object()?
        .iter()
        .filter(|(_, info)| info["space"] == space && opener(info) == Some(identity))
        .find(|(id, _)| stored.get(*id) == Some(frame))
        .map(|(id, _)| id.as_str())
}
/// The current frame of each ranking in a space, normalized as `normalized` does.
async fn stored_frames(index: &Value, space: &str) -> Result<BTreeMap<String, Value>, String> {
    let ids: Vec<String> = index["rankings"]
        .as_object()
        .into_iter()
        .flatten()
        .filter(|(_, info)| info["space"] == space)
        .map(|(id, _)| id.clone())
        .collect();
    if ids.is_empty() {
        return Ok(BTreeMap::new());
    }
    let mut newest: BTreeMap<String, &api::Attitude> = BTreeMap::new();
    let current = api::current(space, &[frame_kind().into()], Some(&ids)).await?;
    for attitude in &current {
        if newest
            .get(&attitude.subject)
            .is_none_or(|seen| seen.seq < attitude.seq)
        {
            newest.insert(attitude.subject.clone(), attitude);
        }
    }
    Ok(newest
        .into_iter()
        .filter_map(|(id, attitude)| {
            let value: Value = serde_json::from_slice(&attitude.value).ok()?;
            Some((id, frame_json(&frame_from(&value), "none")))
        })
        .collect())
}

/// Whether `inspect` shows an attitude on a subject of the ranking: a pending draft passes the
/// lens without the judge gate, since it is in ranking's voice until confirmed (#11).
fn inspected(
    lens: &Lens,
    frame: &Frame,
    target: &str,
    attitude: &api::Attitude,
    pending: bool,
) -> bool {
    [prefer_kind(), tier_kind(), prior_kind_name(), pin_kind()].contains(&attitude.kind.as_str())
        && (target != "self" && !target.starts_with("agent:") || author_matches(attitude, target))
        && if pending {
            lens_view(lens, frame, attitude).is_some()
        } else {
            lens_weight(lens, frame, attitude).is_some()
        }
}

struct Mod;
/// C1's detailed role refusal keeps its name at ranking's C3 boundary.
fn role_failure(failure: host_api::RoleFailureDetailed) -> RoleFailure {
    match failure {
        host_api::RoleFailureDetailed::Refused => RoleFailure::Refused,
        host_api::RoleFailureDetailed::Unavailable => RoleFailure::Unavailable,
        host_api::RoleFailureDetailed::Failed => RoleFailure::Failed,
        host_api::RoleFailureDetailed::ClaimHeld => RoleFailure::ClaimHeld,
        host_api::RoleFailureDetailed::SessionLimit => RoleFailure::SessionLimit,
    }
}
/// A damaged or unavailable index must never be treated as an empty home when
/// advancing a C1-SP marker: that would silently skip existing rankings.
fn event_index(bytes: Option<Vec<u8>>) -> Option<Value> {
    let index = match bytes {
        Some(bytes) => serde_json::from_slice(&bytes).ok()?,
        None => json!({"rankings": {}}),
    };
    index["rankings"].is_object().then_some(index)
}
/// A space need not approve tier or stated-prior kinds when its rankings do
/// not use them. A storage failure still needs another changed-space pass.
fn optional_prior_unavailable(error: &str) -> bool {
    matches!(error, "not_granted" | "not_declared")
}
/// Optional ranking kinds may be unreadable without hiding available preference voices or pins.
fn optional_attitudes(
    result: Result<Vec<api::Attitude>, String>,
) -> Result<Vec<api::Attitude>, String> {
    match result {
        Ok(rows) => Ok(rows),
        Err(error) if optional_prior_unavailable(&error) => Ok(vec![]),
        Err(error) => Err(error),
    }
}
/// Only the page's own current statement satisfies its named retraction check.
fn page_statement_exists(rows: &[api::Attitude], target: &str, kind: &str) -> bool {
    rows.iter().any(|attitude| {
        attitude.subject == target
            && attitude.kind == kind
            && attitude.author == "self"
            && attitude.voice == "self"
    })
}
fn marker_request(bytes: Option<Vec<u8>>) -> Option<String> {
    bytes.and_then(|bytes| String::from_utf8(bytes).ok())
}
fn known_spaces(index: &Value) -> BTreeSet<String> {
    index["rankings"]
        .as_object()
        .into_iter()
        .flat_map(|rankings| rankings.values())
        .filter_map(|info| info["space"].as_str().map(str::to_string))
        .collect()
}
/// C1-SP's space list is checked by attitudes. Intersect it with rankings we own;
/// `reread-all` lists every currently readable space, while a failed read
/// keeps the legacy checked full walk.
fn selected_spaces(
    known: &BTreeSet<String>,
    change_set: Option<&host_api::ChangeSet>,
) -> BTreeSet<String> {
    match change_set {
        Some(set) => set
            .spaces
            .iter()
            .filter(|s| known.contains(*s))
            .cloned()
            .collect(),
        _ => known.clone(),
    }
}
enum SpaceRead {
    Ready(Vec<api::Attitude>),
    /// A partial grant means this ranking's required kinds are unreadable.
    Unreadable,
    /// A transient read failure must leave the marker in place.
    Failed,
}
/// A required C1 failure and any transient optional-kind failure both prevent
/// advancing C1-SP's marker. Missing optional grants leave the read complete.
fn space_read(
    required: Result<Vec<api::Attitude>, String>,
    optional: [Result<Vec<api::Attitude>, String>; 3],
) -> SpaceRead {
    match required {
        Ok(mut current) => {
            let mut failed = false;
            for result in optional {
                match result {
                    Ok(rows) => current.extend(rows),
                    Err(error) if optional_prior_unavailable(&error) => {}
                    Err(_) => failed = true,
                }
            }
            if failed {
                SpaceRead::Failed
            } else {
                SpaceRead::Ready(current)
            }
        }
        Err(error) if optional_prior_unavailable(&error) => SpaceRead::Unreadable,
        Err(_) => SpaceRead::Failed,
    }
}
struct ChangePlan {
    emits: Vec<(String, u64)>,
    marker: Option<String>,
}
/// Pure C1-SP decision: one event emits one mark per changed ranking, and only
/// a complete pass may save the returned marker.
fn plan_changed(
    index: &Value,
    change_set: Option<&host_api::ChangeSet>,
    reads: &BTreeMap<String, SpaceRead>,
    seen: &BTreeMap<String, Option<u64>>,
) -> ChangePlan {
    let read_spaces = selected_spaces(&known_spaces(index), change_set);
    let mut emits = Vec::new();
    let mut complete = true;
    for space in &read_spaces {
        match reads.get(space) {
            Some(SpaceRead::Ready(current)) => {
                if let Some(rankings) = index["rankings"].as_object() {
                    for (id, _) in rankings.iter().filter(|(_, info)| info["space"] == *space) {
                        let mark = ranking_mark(current, &ranking_subjects(index, id));
                        let prior_seen = seen
                            .get(id)
                            .copied()
                            .flatten()
                            .or_else(|| index["seen"][id].as_u64());
                        if prior_seen != Some(mark) {
                            emits.push((id.clone(), mark));
                        }
                    }
                }
            }
            Some(SpaceRead::Unreadable) => {}
            Some(SpaceRead::Failed) | None => complete = false,
        }
    }
    ChangePlan {
        emits,
        marker: if complete {
            change_set.map(|set| set.marker.clone())
        } else {
            None
        },
    }
}
fn marker_if_index_unchanged(
    before: &Value,
    after: &Value,
    marker: Option<String>,
) -> Option<String> {
    (before == after).then_some(marker).flatten()
}
impl exports::mods::attitudes::changes::Guest for Mod {
    async fn changed() -> Result<(), watane::host::refusal::Code> {
        own_identity().map_err(|_| watane::host::refusal::Code::Internal)?;
        use watane::host::refusal::Code;

        // Read ranking-index after the awaited C1-SP call. An index snapshot
        // taken before it can omit a subject whose write the marker covers.
        let marker = marker_request(state::get(CHANGED_MARKER).ok().flatten());
        let change_set = api::changed_spaces(marker).await.ok();
        let index = event_index(state::get("ranking-index").map_err(|_| Code::Internal)?)
            .ok_or(Code::Internal)?;
        let spaces = selected_spaces(&known_spaces(&index), change_set.as_ref());
        let mut reads = BTreeMap::new();
        let mut seen = BTreeMap::new();
        for space in &spaces {
            let required = api::current(space, &read_kinds(), None).await;
            let optional = if required.is_ok() {
                [
                    api::current(space, &[tier_kind().into()], None).await,
                    api::current(space, &[prior_kind_name().into()], None).await,
                    api::current(space, &[pin_kind().into()], None).await,
                ]
            } else {
                [Ok(vec![]), Ok(vec![]), Ok(vec![])]
            };
            let read = space_read(required, optional);
            reads.insert(space.clone(), read);
            if let Some(rankings) = index["rankings"].as_object() {
                for (id, _) in rankings.iter().filter(|(_, info)| info["space"] == *space) {
                    let key = format!("ranking-seen:{id}");
                    let mark = state::get(&key)
                        .map_err(|_| Code::Internal)?
                        .and_then(|bytes| serde_json::from_slice::<u64>(&bytes).ok());
                    seen.insert(id.clone(), mark);
                }
            }
        }
        let plan = plan_changed(&index, change_set.as_ref(), &reads, &seen);
        for (id, mark) in plan.emits {
            let key = format!("ranking-seen:{id}");
            let mut committed = false;
            for _ in 0..3 {
                let current_seen = state::get(&key)
                    .map_err(|_| Code::Internal)?
                    .and_then(|bytes| serde_json::from_slice::<u64>(&bytes).ok())
                    .or_else(|| index["seen"][&id].as_u64());
                if current_seen == Some(mark) {
                    committed = true;
                    break;
                }
                state::put(
                    &key,
                    &serde_json::to_vec(&mark).map_err(|_| Code::Internal)?,
                )
                .map_err(|_| Code::Internal)?;
                changes::order_changed(id.clone()).await?;
                match state::commit() {
                    Ok(()) => {
                        committed = true;
                        break;
                    }
                    Err(state::StateError::Conflict) => continue,
                    Err(_) => return Err(Code::Internal),
                }
            }
            if !committed {
                return Err(Code::Conflict);
            }
        }
        if let Some(next_marker) = plan.marker {
            // Re-read on every commit attempt: a conflict or awaited C1 read
            // may have introduced a ranking, entry, or pair covered by this
            // marker. Leave it old and let the next event re-read that space.
            for _ in 0..3 {
                let latest = event_index(state::get("ranking-index").map_err(|_| Code::Internal)?)
                    .ok_or(Code::Internal)?;
                if marker_if_index_unchanged(&index, &latest, Some(next_marker.clone())).is_none() {
                    return Ok(());
                }
                state::put(CHANGED_MARKER, next_marker.as_bytes()).map_err(|_| Code::Internal)?;
                match state::commit() {
                    Ok(()) => return Ok(()),
                    Err(state::StateError::Conflict) => continue,
                    Err(_) => return Err(Code::Internal),
                }
            }
            return Err(Code::Conflict);
        }
        Ok(())
    }
}
async fn inspect_with_entries(
    ranking: String,
    target: String,
    lens: Lens,
) -> Result<(Vec<Inspection>, Vec<(String, String)>), String> {
    authorize_self_read(&target, &caller::who().unwrap_or_default())?;
    validate_lens(&lens)?;
    let mut view = snapshot(&ranking).await?;
    let included_entries: Vec<_> = view
        .entries
        .iter()
        .filter_map(|(subject, _, _)| {
            view.entry_ids
                .iter()
                .find(|(_, value)| *value == subject)
                .map(|(entry, _)| (subject.clone(), entry.clone()))
        })
        .collect();
    let space = space_of(&local(), &ranking)?;
    let every = target == ranking || target == "self" || target.starts_with("agent:");
    let mut ids: BTreeSet<String> = view
        .pairs
        .iter()
        .filter(|(id, (a, b))| every || target == **id || target == *a || target == *b)
        .map(|(id, _)| id.clone())
        .collect();
    ids.extend(
        view.entry_ids
            .iter()
            .filter(|(entry, subject)| every || target == **entry || target == **subject)
            .map(|(entry, _)| entry.clone()),
    );
    // Pins are optional for ordinary reads, but C3 inspection explicitly exposes
    // current statements on this ranking's entry subjects (F-PF-2).
    if !ids.is_empty() {
        match api::current(
            &space,
            &[pin_kind().into()],
            Some(&ids.iter().cloned().collect::<Vec<_>>()),
        )
        .await
        {
            Ok(pins) => view.attitudes.extend(pins),
            Err(error) if optional_prior_unavailable(&error) => {}
            Err(error) => return Err(error),
        }
    }
    let current = view.attitudes.into_iter().map(|attitude| (attitude, false));
    let pending = api::drafts(&space)
        .await?
        .into_iter()
        .map(|attitude| (attitude, true));
    let visible: Vec<_> = current
        .chain(pending)
        .filter(|(attitude, pending)| {
            ids.contains(&attitude.subject)
                && inspected(&lens, &view.frame, &target, attitude, *pending)
        })
        .collect();
    Ok((
        visible
            .into_iter()
            .map(|(attitude, _)| Inspection {
                source: attitude.prov.source,
                id: attitude.id,
                author: attitude.author,
                voice: attitude.voice,
                subject: attitude.subject,
                value: attitude.value,
                basis: attitude.basis,
                state: attitude.state,
                seq: attitude.seq,
            })
            .collect(),
        included_entries,
    ))
}

impl Guest for Mod {
    async fn role_voice(ranking: String, role: String, profile: String) -> Result<String, String> {
        let identity = own_identity()?;
        let (_, frame) = frame_for(&ranking).await?;
        enabled_role_voice(&frame, identity, &role, &profile)
    }
    async fn list(space: String) -> Result<Vec<RankingRecord>, String> {
        own_identity()?;
        declare(&[], false).await?;
        let index = local();
        if !index["rankings"]
            .as_object()
            .is_some_and(|rankings| rankings.values().any(|info| info["space"] == space))
        {
            return Ok(vec![]);
        }
        let current = api::current(&space, &read_kinds(), None).await?;
        let mut out = Vec::new();
        if let Some(rankings) = index["rankings"].as_object() {
            for (id, info) in rankings {
                if info["space"] != space {
                    continue;
                }
                let view = match snapshot_from(&index, id, &current) {
                    Ok(view) => view,
                    Err(code) if code == "frame_missing" && info["demo"] == true => continue,
                    Err(code) => return Err(code),
                };
                if view.frame.archived {
                    continue;
                }
                out.push(RankingRecord {
                    id: id.clone(),
                    space: space.clone(),
                    // The creator is the participant; S249 stored the page as `page`.
                    creator: "self".into(),
                    entries: view.entries.len() as u32,
                    frame: view.frame,
                });
            }
        }
        Ok(out)
    }
    async fn demo_pair(space: String) -> Result<Option<String>, String> {
        own_identity()?;
        let identity = caller::identity().unwrap_or_default();
        let index = local();
        let Some((id, _)) =
            index["rankings"]
                .as_object()
                .into_iter()
                .flatten()
                .find(|(_, info)| {
                    info["space"] == space
                        && opener(info) == Some(&identity)
                        && info["demo"] == true
                        && info["demo_done"] != true
                })
        else {
            return Ok(None);
        };
        let pair = index["pairs"][id]
            .as_object()
            .and_then(|pairs| pairs.values().find_map(Value::as_str));
        Ok(pair.map(str::to_string))
    }
    async fn run_demo(space: String) -> Result<String, String> {
        own_identity()?;
        if space.is_empty() {
            return Err("invalid_space".into());
        }
        declare(&[], true).await?;
        let identity = caller::identity().unwrap_or_default();
        let frame = Frame {
            title: "Rank fifteen films".into(),
            criterion: "Which film is better made?".into(),
            open: true,
            top_k: 5,
            comparer_profiles: vec!["careful".into(), "quick".into()],
            judge_profiles: vec!["craft".into()],
            judge_voices: vec![],
            muted_voices: vec![],
            archived: false,
        };
        let films = [
            "Arrival",
            "Moonlight",
            "The Grand Budapest Hotel",
            "Spirited Away",
            "Parasite",
            "Inside Out",
            "The Social Network",
            "Mad Max: Fury Road",
            "Get Out",
            "The Lives of Others",
            "Roma",
            "The Farewell",
            "Whiplash",
            "The Martian",
            "Past Lives",
        ];
        let mut index = local();
        let existing = index["rankings"]
            .as_object()
            .into_iter()
            .flatten()
            .find(|(_, info)| {
                info["space"] == space && opener(info) == Some(&identity) && info["demo"] == true
            })
            .map(|(id, _)| id.clone());
        let id = if let Some(id) = existing {
            id
        } else {
            // Register the seed before any attitude is published. A retry reuses this subject.
            let id = construct_ranking(&space, &frame).await?;
            index["rankings"][&id] =
                json!({"space":space,"creator":"self","opener":identity,"demo":true});
            save(&index)?;
            id
        };
        if index["rankings"][&id]["demo_done"] == true {
            return Ok(id);
        }
        // Role declaration does not write an attitude. First use still requires approval and enablement.
        declare_frame_roles(&frame).await?;
        for film in films {
            if index["entries"][&id]
                .as_object()
                .is_some_and(|entries| entries.values().any(|entry| entry["title"] == film))
            {
                continue;
            }
            construct_entry(&id, &space, film, "").await?;
            index = local();
        }
        let entries = index["entries"][&id]
            .as_object()
            .ok_or("demo_incomplete")?
            .clone();
        let item_for = |title: &str| {
            entries
                .iter()
                .find(|(_, info)| info["title"] == title)
                .map(|(item, _)| item.clone())
                .ok_or("demo_incomplete".to_string())
        };
        let mut a = item_for("Arrival")?;
        let mut b = item_for("Moonlight")?;
        if a > b {
            std::mem::swap(&mut a, &mut b);
        }
        let pair_key = format!("{a}|{b}");
        let pair = if let Some(pair) = index["pairs"][&id][&pair_key].as_str() {
            pair.to_string()
        } else {
            let pair = api::subject(
                &space,
                pair_kind(),
                "Arrival or Moonlight?",
                &format!(
                    "Criterion: {}\nA: Arrival\n\nB: Moonlight\n",
                    frame.criterion
                ),
                &[id.clone(), a, b],
            )
            .await?;
            index["pairs"][&id][&pair_key] = json!(pair);
            save(&index)?;
            pair
        };
        if index["rankings"][&id]["replayed"] != true {
            let recorded = api::current(
                &space,
                &[prefer_kind().into()],
                Some(std::slice::from_ref(&pair)),
            )
            .await?
            .into_iter()
            .any(|attitude| {
                attitude.subject == pair
                    && attitude.voice
                        == owned_role_voice(
                            own_identity().expect("identity checked at entry"),
                            "comparer",
                            "careful",
                        )
                    && attitude.prov.source == "recorded"
            });
            if recorded {
                index["rankings"][&id]["replayed"] = json!(true);
                save(&index)?;
            } else {
                // The shipped cassette's `answer` is UTF-8 `equal`; demo_e2e checks this pin.
                api::replay(&space, "comparer-careful", &pair, b"equal").await?;
                index["rankings"][&id]["replayed"] = json!(true);
                save(&index)?;
            }
        }
        let subject = record(&id).await?;
        if index["rankings"][&id]["frame_published"] != true {
            write_frame(&subject, &frame, "none").await?;
            index["rankings"][&id]["frame_published"] = json!(true);
            save(&index)?;
        }
        for (_, info) in entries {
            let entry = info["id"].as_str().ok_or("demo_incomplete")?;
            if index["rankings"][&id]["published"][entry] == true {
                continue;
            }
            publish_entry(&space, entry).await?;
            index["rankings"][&id]["published"][entry] = json!(true);
            save(&index)?;
        }
        index["rankings"][&id]["demo_done"] = json!(true);
        save(&index)?;
        changes::order_changed(id.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn open_ranking(space: String, frame: Frame) -> Result<String, String> {
        own_identity()?;
        declare(&[], true).await?;
        if frame.title.trim().is_empty() || frame.criterion.trim().is_empty() {
            return Err("invalid_frame".into());
        }
        let identity = caller::identity().unwrap_or_default();
        let index = local();
        let stored = stored_frames(&index, &space).await?;
        if let Some(id) = reopened(&index, &space, &identity, &normalized(&frame), &stored) {
            return Ok(id.to_string());
        }
        let id = construct_ranking(&space, &frame).await?;
        let subject = record(&id).await?;
        write_frame(&subject, &frame, "none").await?;
        // The open call already emits for its frame. Seed its observed mark so
        // a queued delivery of that same write does not emit it a second time.
        // A later C1 write changes the mark and still emits from `changed`.
        let current = api::current(&space, &read_kinds(), None).await.ok();
        let mut index = local();
        index["rankings"][&id] =
            json!({"space":space,"creator":"self","opener":identity,"demo":false});
        if let Some(current) = current {
            let mark = ranking_mark(&current, &ranking_subjects(&index, &id));
            state::put(
                &format!("ranking-seen:{id}"),
                &serde_json::to_vec(&mark).map_err(|error| error.to_string())?,
            )
            .map_err(|error| format!("{error:?}"))?;
        }
        save(&index)?;
        changes::order_changed(id.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn set_frame(ranking: String, frame: Frame) -> Result<(), String> {
        own_identity()?;
        require_governor(&ranking)?;
        let (subject, _, prior) = stored_frame(&ranking).await?;
        write_frame(&subject, &frame, &prior).await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())
    }
    async fn archive(ranking: String) -> Result<(), String> {
        own_identity()?;
        require_governor(&ranking)?;
        let (subject, mut frame, prior) = stored_frame(&ranking).await?;
        frame.archived = true;
        write_frame(&subject, &frame, &prior).await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())
    }
    async fn entries(ranking: String) -> Result<Vec<EntryRecord>, String> {
        own_identity()?;
        let mut entries = snapshot(&ranking).await?.entries;
        entries.sort_by(|a, b| by_id(&a.0, &b.0));
        Ok(entries
            .into_iter()
            .map(|(subject, title, body)| EntryRecord {
                subject,
                title,
                body,
                included: true,
            })
            .collect())
    }
    async fn add(ranking: String, subjects: Vec<String>) -> Result<(), String> {
        own_identity()?;
        let (parent, frame) = frame_for(&ranking).await?;
        if !frame.open {
            require_governor(&ranking)?;
        }
        for subject in subjects {
            let kind = kind_of(&subject)?;
            if !KINDS.contains(&kind.as_str()) {
                declare(&[kind], true).await?;
            }
            let item = record(&subject).await?;
            if item.space != parent.space {
                return Err("wrong_space".into());
            }
            let mut index = local();
            let entry = if let Some(id) = entry_id(&index, &ranking, &subject) {
                id
            } else {
                let id = api::subject(
                    &parent.space,
                    entry_kind(),
                    &item.title,
                    "",
                    &[ranking.clone(), subject.clone()],
                )
                .await?;
                index["entries"][&ranking][&subject] =
                    json!({"id":id,"title":item.title,"body":item.body});
                save(&index)?;
                id
            };
            api::state(
                &parent.space,
                &entry,
                include_kind(),
                b"in",
                "opinion",
                &provenance(),
                &voice(),
            )
            .await?;
        }
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(())
    }
    async fn create_entry(
        ranking: String,
        title: String,
        body: String,
        link: String,
    ) -> Result<String, String> {
        own_identity()?;
        let (parent, frame) = frame_for(&ranking).await?;
        if !frame.open {
            require_governor(&ranking)?;
        }
        if title.trim().is_empty() {
            return Err("empty_title".into());
        }
        let (item, entry) =
            construct_entry(&ranking, &parent.space, &title, &entry_body(&body, &link)).await?;
        publish_entry(&parent.space, &entry).await?;
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(item)
    }
    async fn remove(ranking: String, subjects: Vec<String>) -> Result<(), String> {
        own_identity()?;
        let (parent, frame) = frame_for(&ranking).await?;
        if !frame.open {
            require_governor(&ranking)?;
        }
        let index = local();
        for subject in subjects {
            let entry = entry_id(&index, &ranking, &subject).ok_or("entry_missing")?;
            api::state(
                &parent.space,
                &entry,
                include_kind(),
                b"out",
                "opinion",
                &provenance(),
                &voice(),
            )
            .await?;
        }
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(())
    }
    async fn prefer(
        ranking: String,
        a: String,
        b: String,
        choice: String,
        basis: String,
        mode: String,
    ) -> Result<String, String> {
        own_identity()?;
        let view = snapshot(&ranking).await?;
        let frame = &view.frame;
        if ![&a, &b]
            .iter()
            .all(|id| view.entries.iter().any(|(entry, _, _)| entry == *id))
        {
            return Err("entry_missing".into());
        }
        if !matches!(choice.as_str(), "a" | "b" | "equal")
            || !matches!(basis.as_str(), "opinion" | "assessment")
        {
            return Err("invalid_preference".into());
        }
        if basis == "assessment" && !frame.judge_voices.iter().any(|v| v == "self") {
            return Err("judge_not_enabled".into());
        }
        let (first, second) = if a < b { (&a, &b) } else { (&b, &a) };
        let canonical = if choice == "equal" {
            "equal"
        } else if (choice == "a" && &a == first) || (choice == "b" && &b == first) {
            "a"
        } else {
            "b"
        };
        if !matches!(mode.as_str(), "state" | "draft") {
            return Err("invalid_mode".into());
        }
        if caller::who().unwrap_or_default() != "page" && mode == "state" {
            return Err("external_voice_unavailable".into());
        }
        if first == second {
            return Err("same_entry".into());
        }
        let pair = ensure_pair(&ranking, first, second, &view).await?;
        let result = api::draft(
            &space_of(&local(), &ranking)?,
            &pair,
            prefer_kind(),
            canonical.as_bytes(),
            &basis,
            &api::SourceProvenance {
                source: draft_source(
                    &caller::who().unwrap_or_default(),
                    &caller::identity().unwrap_or_default(),
                ),
            },
            &voice(),
        )
        .await?;
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(result)
    }
    async fn tier(
        ranking: String,
        subject: String,
        tier: String,
        mode: String,
    ) -> Result<String, String> {
        own_identity()?;
        let (parent, _, prior) = stored_frame(&ranking).await?;
        if prior != "tiers" {
            return Err("prior_not_tiers".into());
        }
        if fuse::tier_value(&tier).is_none() {
            return Err("invalid_tier".into());
        }
        check_mode(&mode)?;
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let id = api::draft(
            &parent.space,
            &entry,
            tier_kind(),
            tier.as_bytes(),
            "opinion",
            // An agent's tier draft names the agent, as a stated prior's does.
            &api::SourceProvenance {
                source: draft_source(
                    &caller::who().unwrap_or_default(),
                    &caller::identity().unwrap_or_default(),
                ),
            },
            &voice(),
        )
        .await?;
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn prior(
        ranking: String,
        subject: String,
        per_mille: u32,
        label: String,
        source: String,
        mode: String,
    ) -> Result<String, String> {
        own_identity()?;
        let (parent, _, prior) = stored_frame(&ranking).await?;
        if prior != "stated" {
            return Err("prior_not_stated".into());
        }
        if per_mille > 1000 {
            return Err("invalid_prior".into());
        }
        let label = label.trim();
        if label.is_empty() {
            return Err("empty_label".into());
        }
        if label.chars().count() > 120 {
            return Err("label_too_long".into());
        }
        check_mode(&mode)?;
        // The provenance names where a prior came from: the page, or the calling mod and its source.
        let source = source.trim();
        let source = if caller::who().unwrap_or_default() == "page" {
            if source.is_empty() {
                page_source(own_identity().expect("identity checked at entry"))
            } else {
                source.to_string()
            }
        } else if source.is_empty() {
            return Err("source_required".into());
        } else {
            format!("{}: {source}", caller::identity().unwrap_or_default())
        };
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let value =
            serde_json::to_vec(&json!({"per_mille": per_mille, "label": label, "source": source}))
                .map_err(|_| "encode_error")?;
        let id = api::draft(
            &parent.space,
            &entry,
            prior_kind_name(),
            &value,
            "opinion",
            &api::SourceProvenance {
                source: source.clone(),
            },
            &voice(),
        )
        .await?;
        changes::order_changed(ranking.clone())
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn pin(
        ranking: String,
        subject: String,
        pinned: bool,
        mode: String,
    ) -> Result<String, String> {
        own_identity()?;
        check_mode(&mode)?;
        space_of(&local(), &ranking)?;
        let (parent, _) = frame_for(&ranking).await?;
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let id = api::draft(
            &parent.space,
            &entry,
            pin_kind(),
            if pinned { b"in" } else { b"out" },
            "opinion",
            &api::SourceProvenance {
                source: draft_source(
                    &caller::who().unwrap_or_default(),
                    &caller::identity().unwrap_or_default(),
                ),
            },
            &voice(),
        )
        .await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn prefer_as(
        ranking: String,
        a: String,
        b: String,
        choice: String,
        basis: String,
        voice: String,
    ) -> Result<String, String> {
        own_identity()?;
        let named_mod = direct_caller(
            &voice,
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        let view = snapshot(&ranking).await?;
        if a == b {
            return Err("same_entry".into());
        }
        if ![&a, &b]
            .iter()
            .all(|id| view.entries.iter().any(|(entry, _, _)| entry == *id))
        {
            return Err("entry_missing".into());
        }
        if !matches!(choice.as_str(), "a" | "b" | "equal")
            || !matches!(basis.as_str(), "opinion" | "assessment")
        {
            return Err("invalid_preference".into());
        }
        let (first, second) = if a < b { (&a, &b) } else { (&b, &a) };
        let canonical = if choice == "equal" {
            "equal"
        } else if (choice == "a" && &a == first) || (choice == "b" && &b == first) {
            "a"
        } else {
            "b"
        };
        // A new pair needs a C1 subject. Probe direct write authority against an
        // absent subject first, so a consent refusal cannot leave a pair behind.
        // S626 checks the write grant and self-state consent before subject lookup.
        let space = space_of(&local(), &ranking)?;
        match api::state_as(
            &space,
            "",
            prefer_kind(),
            canonical.as_bytes(),
            &basis,
            &api::SourceProvenance {
                source: own_source(own_identity().expect("identity checked at entry")),
            },
            &voice,
            named_mod.clone(),
        )
        .await
        {
            Err(error) if error == "subject_missing" => {}
            Err(error) => return Err(error),
            Ok(_) => return Err("invalid_provider_preflight".into()),
        }
        let pair = ensure_pair(&ranking, first, second, &view).await?;
        let id = api::state_as(
            &space,
            &pair,
            prefer_kind(),
            canonical.as_bytes(),
            &basis,
            &api::SourceProvenance {
                source: named_mod.clone().unwrap_or_else(|| {
                    own_source(own_identity().expect("identity checked at entry"))
                }),
            },
            &voice,
            named_mod,
        )
        .await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn tier_as(
        ranking: String,
        subject: String,
        tier: String,
        voice: String,
    ) -> Result<String, String> {
        own_identity()?;
        let named_mod = direct_caller(
            &voice,
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        let (parent, _, prior) = stored_frame(&ranking).await?;
        if prior != "tiers" {
            return Err("prior_not_tiers".into());
        }
        if fuse::tier_value(&tier).is_none() {
            return Err("invalid_tier".into());
        }
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let id = api::state_as(
            &parent.space,
            &entry,
            tier_kind(),
            tier.as_bytes(),
            "opinion",
            &api::SourceProvenance {
                source: named_mod.clone().unwrap_or_else(|| {
                    own_source(own_identity().expect("identity checked at entry"))
                }),
            },
            &voice,
            named_mod,
        )
        .await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn prior_as(
        ranking: String,
        subject: String,
        per_mille: u32,
        label: String,
        source: String,
        voice: String,
    ) -> Result<String, String> {
        own_identity()?;
        let named_mod = direct_caller(
            &voice,
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        let (parent, _, prior) = stored_frame(&ranking).await?;
        if prior != "stated" {
            return Err("prior_not_stated".into());
        }
        if per_mille > 1000 {
            return Err("invalid_prior".into());
        }
        let label = label.trim();
        if label.is_empty() {
            return Err("empty_label".into());
        }
        if label.chars().count() > 120 {
            return Err("label_too_long".into());
        }
        let source = source.trim();
        let source = match (named_mod.as_deref(), source.is_empty()) {
            (None, true) => page_source(own_identity().expect("identity checked at entry")),
            (None, false) => source.into(),
            (Some(_), true) => return Err("source_required".into()),
            (Some(name), false) => format!("{name}: {source}"),
        };
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let value =
            serde_json::to_vec(&json!({"per_mille": per_mille, "label": label, "source": source}))
                .map_err(|_| "encode_error")?;
        let id = api::state_as(
            &parent.space,
            &entry,
            prior_kind_name(),
            &value,
            "opinion",
            &api::SourceProvenance {
                source: source.clone(),
            },
            &voice,
            named_mod,
        )
        .await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn pin_as(
        ranking: String,
        subject: String,
        pinned: bool,
        voice: String,
    ) -> Result<String, String> {
        own_identity()?;
        let named_mod = direct_caller(
            &voice,
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        let (parent, _) = frame_for(&ranking).await?;
        let entry = included_entry(&ranking, &parent.space, &subject).await?;
        let id = api::state_as(
            &parent.space,
            &entry,
            pin_kind(),
            if pinned { b"in" } else { b"out" },
            "opinion",
            &api::SourceProvenance {
                source: named_mod.clone().unwrap_or_else(|| {
                    own_source(own_identity().expect("identity checked at entry"))
                }),
            },
            &voice,
            named_mod,
        )
        .await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())?;
        Ok(id)
    }
    async fn retract_as(
        ranking: String,
        a: String,
        b: Option<String>,
        kind: String,
        voice: String,
    ) -> Result<(), String> {
        own_identity()?;
        let who = caller::who().unwrap_or_default();
        let named_mod = direct_caller(&voice, &who, &caller::identity().unwrap_or_default())?;
        let index = local();
        let space = space_of(&index, &ranking)?;
        let (target, attitude_kind) = match kind.as_str() {
            "prefer" => {
                let b = b.ok_or("second_entry_required")?;
                if a == b {
                    return Err("same_entry".into());
                }
                let view = snapshot(&ranking).await?;
                if ![&a, &b]
                    .iter()
                    .all(|id| view.entries.iter().any(|entry| &entry.0 == *id))
                {
                    return Err("entry_missing".into());
                }
                let (first, second) = if a < b { (&a, &b) } else { (&b, &a) };
                let pair = pair_id(&index, &ranking, first, second)
                    .or(cached_pair(&ranking, first, second)?)
                    .ok_or("pair_missing")?;
                (pair, prefer_kind())
            }
            "tier" | "prior" | "pin" => {
                if b.is_some() {
                    return Err("unexpected_second_entry".into());
                }
                let entry = included_entry(&ranking, &space, &a).await?;
                (
                    entry,
                    match kind.as_str() {
                        "tier" => tier_kind(),
                        "prior" => prior_kind_name(),
                        _ => pin_kind(),
                    },
                )
            }
            _ => return Err("invalid_kind".into()),
        };
        if who == "page" {
            let current = api::current(
                &space,
                &[attitude_kind.into()],
                Some(std::slice::from_ref(&target)),
            )
            .await?;
            if !page_statement_exists(&current, &target, attitude_kind) {
                return Err("statement_missing".into());
            }
        }
        api::retract_as(&space, &target, attitude_kind, &voice, named_mod).await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())
    }
    async fn replace_agent_set(
        ranking: String,
        priors: Vec<AgentPrior>,
        preferences: Vec<AgentPreference>,
    ) -> Result<AgentSetResult, String> {
        own_identity()?;
        let named_mod = set_caller(
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        if priors.len().saturating_add(preferences.len()) > 1024 {
            return Err("list_too_large".into());
        }
        let view = snapshot(&ranking).await?;
        let (mut planned, pairs) = plan_agent_set(&view, &named_mod, priors, preferences)?;
        let space = space_of(&local(), &ranking)?;
        let mut kinds: Vec<String> = vec![prefer_kind().into()];
        // Check C1 authority before creating any pair subject. C1 performs the final atomic check.
        if !pairs.is_empty() {
            match api::state_as(
                &space,
                "",
                prefer_kind(),
                b"a",
                "opinion",
                &provenance(),
                "agent",
                Some(named_mod.clone()),
            )
            .await
            {
                Err(error) if error == "subject_missing" => {}
                Err(error) => return Err(error),
                Ok(_) => return Err("invalid_provider_preflight".into()),
            }
        }
        // The prior kind participates in retraction even when this frame does not currently
        // take priors. An ungranted prior kind is optional only for a priors-free set.
        match api::state_as(
            &space,
            "",
            prior_kind_name(),
            b"{}",
            "opinion",
            &provenance(),
            "agent",
            Some(named_mod.clone()),
        )
        .await
        {
            Err(error) if error == "subject_missing" => kinds.push(prior_kind_name().into()),
            Err(error) if optional_prior_unavailable(&error) && planned.is_empty() => {}
            Err(error) => return Err(error),
            Ok(_) => return Err("invalid_provider_preflight".into()),
        }
        for (a, b, value, basis) in pairs {
            let pair = ensure_pair(&ranking, &a, &b, &view).await?;
            planned.push(api::ReplacementEntry {
                subject: pair,
                kind: prefer_kind().into(),
                value: value.into_bytes(),
                basis,
                prov: api::SourceProvenance {
                    source: named_mod.clone(),
                },
            });
        }
        let result = api::replace_agent_set(&space, &ranking, kinds, planned, named_mod).await?;
        // C1 emits changed once for a changed set; ranking's checked echo emits order-changed once.
        Ok(AgentSetResult {
            stated: result.stated,
            retracted: result.retracted,
            unchanged: result.unchanged,
        })
    }
    async fn agent_set(ranking: String) -> Result<AgentSetSnapshot, String> {
        own_identity()?;
        let named_mod = set_caller(
            &caller::who().unwrap_or_default(),
            &caller::identity().unwrap_or_default(),
        )?;
        let view = snapshot(&ranking).await?;
        let space = space_of(&local(), &ranking)?;
        let voice = format!("{}/for:{named_mod}", voice());
        // The snapshot already contains preferences and stated priors. On another prior choice,
        // read only the prior kind to reveal any held statements left from an earlier choice.
        let mut rows = view.attitudes.clone();
        if view.prior != "stated" {
            rows.extend(optional_attitudes(
                api::current(&space, &[prior_kind_name().into()], None).await,
            )?);
        }
        let included: BTreeSet<&str> = view.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        let mut result = AgentSetSnapshot {
            priors: vec![],
            preferences: vec![],
        };
        for row in rows.into_iter().filter(|row| row.voice == voice) {
            if row.kind == prior_kind_name() {
                let Some(subject) = view.entry_ids.get(&row.subject) else {
                    continue;
                };
                if !included.contains(subject.as_str()) {
                    continue;
                }
                let value: Value =
                    serde_json::from_slice(&row.value).map_err(|_| "invalid_prior")?;
                result.priors.push(AgentPrior {
                    subject: subject.clone(),
                    per_mille: value["per_mille"]
                        .as_u64()
                        .and_then(|n| u32::try_from(n).ok())
                        .ok_or("invalid_prior")?,
                    label: value["label"].as_str().ok_or("invalid_prior")?.into(),
                    source: caller_prior_source(
                        value["source"].as_str().ok_or("invalid_prior")?,
                        &named_mod,
                    ),
                });
            } else if row.kind == prefer_kind() {
                let Some((a, b)) = view.pairs.get(&row.subject) else {
                    continue;
                };
                if !included.contains(a.as_str()) || !included.contains(b.as_str()) {
                    continue;
                }
                let choice = std::str::from_utf8(&row.value).map_err(|_| "invalid_preference")?;
                result.preferences.push(AgentPreference {
                    a: a.clone(),
                    b: b.clone(),
                    choice: choice.into(),
                    basis: row.basis,
                });
            }
        }
        result.priors.sort_by(|a, b| a.subject.cmp(&b.subject));
        result
            .preferences
            .sort_by(|a, b| (&a.a, &a.b).cmp(&(&b.a, &b.b)));
        Ok(result)
    }
    async fn attributions(
        ranking: String,
        ids: Vec<String>,
    ) -> Result<Vec<StatementAttribution>, String> {
        own_identity()?;
        if ids.len() > 1024 {
            return Err("list_too_large".into());
        }
        if ids.is_empty() {
            return Ok(vec![]);
        }
        // This call is available to C3 callers without an attitudes read grant.
        // Resolve the widest current inspection once, plus pending drafts, before
        // asking C1 for attribution on any requested id.
        let empty_lens = Lens {
            voices: vec![],
            basis: "both".into(),
            weights: vec![],
        };
        let visible: BTreeSet<String> = Self::inspect(ranking.clone(), ranking.clone(), empty_lens)
            .await?
            .into_iter()
            .chain(Self::pending_drafts(ranking.clone()).await?)
            .map(|row| row.id)
            .collect();
        let ids: Vec<String> = ids.into_iter().filter(|id| visible.contains(id)).collect();
        if ids.is_empty() {
            return Ok(vec![]);
        }
        let space = space_of(&local(), &ranking)?;
        Ok(api::attributions(&space, &ids)
            .await?
            .into_iter()
            .map(|row| StatementAttribution {
                id: row.id,
                stated_by: row.stated_by,
                named_mod: row.named_mod,
            })
            .collect())
    }
    async fn choose_prior(ranking: String, prior: String) -> Result<(), String> {
        own_identity()?;
        require_governor(&ranking)?;
        if !PRIORS.contains(&prior.as_str()) {
            return Err("invalid_prior_choice".into());
        }
        let (subject, frame, _) = stored_frame(&ranking).await?;
        if let Some(kind) = prior_kind(&prior) {
            api::current(
                &subject.space,
                &[kind.into()],
                Some(std::slice::from_ref(&subject.id)),
            )
            .await?;
        }
        write_frame(&subject, &frame, &prior).await?;
        changes::order_changed(ranking)
            .await
            .map_err(|_| "order_changed_failed".to_string())
    }
    async fn chosen_prior(ranking: String) -> Result<String, String> {
        own_identity()?;
        stored_frame(&ranking).await.map(|(_, _, prior)| prior)
    }
    async fn standings(ranking: String, lens: Lens, k: u32) -> Result<Vec<Standing>, String> {
        own_identity()?;
        validate_lens(&lens)?;
        let view = snapshot_for_lens(&ranking, &lens).await?;
        let prefs = preferences(&view, &lens);
        Ok(lens_lines(&view, &prefs, &priors(&view, &lens), k, &lens)
            .into_iter()
            .map(standing)
            .collect())
    }
    async fn pinned(ranking: String) -> Result<Vec<String>, String> {
        own_identity()?;
        let index = local();
        let space = space_of(&index, &ranking)?;
        let mut view = snapshot_in(&index, &ranking).await?;
        view.attitudes.extend(optional_attitudes(
            api::current(&space, &[pin_kind().into()], None).await,
        )?);
        Ok(pinned_subjects(&view))
    }
    async fn agent_voices(ranking: String) -> Result<Vec<String>, String> {
        own_identity()?;
        // The mod voice-names refusal in tests/s627_direct_e2e.py guards this call site.
        require_governor(&ranking)?;
        let index = local();
        let space = space_of(&index, &ranking)?;
        let view = snapshot_in(&index, &ranking).await?;
        let mut attitudes = view.attitudes;
        for kind in [tier_kind(), prior_kind_name(), pin_kind()] {
            attitudes.extend(optional_attitudes(
                api::current(&space, &[kind.into()], None).await,
            )?);
        }
        Ok(mod_agent_voices(
            &attitudes,
            &ranking_subjects(&index, &ranking),
        ))
    }
    async fn order_version(ranking: String) -> Result<u64, String> {
        own_identity()?;
        let index = local();
        let mut view = snapshot_in(&index, &ranking).await?;
        let space = space_of(&index, &ranking)?;
        match api::current(&space, &[pin_kind().into()], None).await {
            Ok(pins) => view.attitudes.extend(pins),
            Err(error) if optional_prior_unavailable(&error) => {}
            Err(error) => return Err(error),
        }
        Ok(ranking_mark(
            &view.attitudes,
            &ranking_subjects(&index, &ranking),
        ))
    }
    async fn view_version(ranking: String) -> Result<ViewStamp, String> {
        own_identity()?;
        let index = local();
        let space = space_of(&index, &ranking)?;
        let subjects: Vec<String> = page_view_subjects(&index, &ranking, &space, true)
            .into_iter()
            .collect();
        let mut current = api::current(&space, &read_kinds(), Some(&subjects)).await?;
        let mut unreadable_kinds = Vec::new();
        for kind in [tier_kind(), prior_kind_name(), pin_kind()] {
            match api::current(&space, &[kind.into()], Some(&subjects)).await {
                Ok(rows) => current.extend(rows),
                Err(error) if optional_prior_unavailable(&error) => {
                    unreadable_kinds.push(kind.to_string());
                }
                Err(error) => return Err(error),
            }
        }
        let drafts = api::drafts(&space).await?;
        let mark = page_view_mark(
            &index,
            &ranking,
            &space,
            &current,
            &drafts,
            &unreadable_kinds,
        )?;
        Ok(ViewStamp {
            mark,
            unreadable_kinds,
        })
    }
    async fn order(ranking: String, lens: Lens) -> Result<Vec<Row>, String> {
        own_identity()?;
        validate_lens(&lens)?;
        let view = snapshot_for_lens(&ranking, &lens).await?;
        let mut out: Vec<_> = lens_lines(
            &view,
            &preferences(&view, &lens),
            &priors(&view, &lens),
            0,
            &lens,
        )
        .into_iter()
        .filter(|line| is_people_first(&lens) || line.fused.is_some())
        .map(row)
        .collect();
        if !is_people_first(&lens) {
            for item in &mut out {
                item.certainty = "likely".into();
            }
        }
        Ok(out)
    }
    async fn top(ranking: String, lens: Lens, k: u32) -> Result<Vec<Row>, String> {
        own_identity()?;
        validate_lens(&lens)?;
        let view = snapshot_for_lens(&ranking, &lens).await?;
        let limit = if k == 0 { view.frame.top_k.max(1) } else { k } as usize;
        Ok(lens_lines(
            &view,
            &preferences(&view, &lens),
            &priors(&view, &lens),
            k,
            &lens,
        )
        .into_iter()
        .take(limit)
        .filter(|line| is_people_first(&lens) || line.fused.is_some())
        .map(row)
        .collect())
    }
    async fn own(ranking: String, author: String, lens: Lens) -> Result<Vec<OwnRow>, String> {
        own_identity()?;
        validate_lens(&lens)?;
        let view = snapshot(&ranking).await?;
        Ok(own_rows(&view, &lens, &author))
    }
    async fn next_pairs(
        ranking: String,
        lens: Lens,
        taker: String,
        count: u32,
    ) -> Result<Vec<Pair>, String> {
        own_identity()?;
        Self::next_pairs_excluding(ranking, lens, taker, count, Vec::new()).await
    }
    async fn next_pairs_excluding(
        ranking: String,
        lens: Lens,
        taker: String,
        count: u32,
        exclude: Vec<String>,
    ) -> Result<Vec<Pair>, String> {
        own_identity()?;
        authorize_self_read(&taker, &caller::who().unwrap_or_default())?;
        validate_lens(&lens)?;
        let excluded: BTreeSet<String> = exclude.into_iter().collect();
        let view = snapshot_for_lens(&ranking, &lens).await?;
        let prefs = preferences(&view, &lens);
        let mut drafts = BTreeSet::new();
        if taker == "self" {
            for draft in api::drafts(&space_of(&local(), &ranking)?).await? {
                if draft.kind == prefer_kind()
                    && let Some(pair) = view.pairs.get(&draft.subject)
                {
                    drafts.insert(pair.clone());
                }
            }
        }
        let mut out = Vec::new();
        for offer in planned_pairs(&view, &prefs, &lens, &taker, &drafts, count, &excluded) {
            let id = work_pair(&ranking, &offer.a, &offer.b, &view).await?;
            out.push(Pair {
                id,
                a: offer.a,
                b: offer.b,
                need: offer.need.into(),
                reason: offer.reason.into(),
                priority: offer.priority,
            });
        }
        Ok(out)
    }
    async fn inspect(
        ranking: String,
        target: String,
        lens: Lens,
    ) -> Result<Vec<Inspection>, String> {
        own_identity()?;
        inspect_with_entries(ranking, target, lens)
            .await
            .map(|(rows, _)| rows)
    }
    async fn entry_inspections(
        ranking: String,
        lens: Lens,
    ) -> Result<Vec<EntryInspectionSet>, String> {
        own_identity()?;
        // `inspect(ranking)` is already the widest C3 inspection. Grouping its
        // checked rows does not grant another caller a new read authority.
        let (rows, entries) = inspect_with_entries(ranking.clone(), ranking, lens).await?;
        Ok(entries
            .into_iter()
            .map(|(subject, entry)| EntryInspectionSet {
                entry: subject,
                rows: rows
                    .iter()
                    .filter(|row| row.subject == entry)
                    .cloned()
                    .collect(),
            })
            .collect())
    }
    async fn pending_drafts(ranking: String) -> Result<Vec<Inspection>, String> {
        own_identity()?;
        let index = local();
        let space = space_of(&index, &ranking)?;
        let pairs: BTreeSet<_> = index["pairs"][&ranking]
            .as_object()
            .into_iter()
            .flat_map(|pairs| pairs.values())
            .filter_map(Value::as_str)
            .collect();
        let entries: BTreeSet<_> = index["entries"][&ranking]
            .as_object()
            .into_iter()
            .flat_map(|entries| entries.values())
            .filter_map(|v| v.as_str().or_else(|| v["id"].as_str()))
            .collect();
        Ok(api::drafts(&space)
            .await?
            .into_iter()
            .filter(|a| {
                (a.kind == prefer_kind() && pairs.contains(a.subject.as_str()))
                    || ((a.kind == tier_kind()
                        || a.kind == prior_kind_name()
                        || a.kind == pin_kind())
                        && entries.contains(a.subject.as_str()))
            })
            .map(|a| Inspection {
                id: a.id,
                author: a.author,
                voice: a.voice,
                subject: a.subject,
                value: a.value,
                basis: a.basis,
                state: a.state,
                source: a.prov.source,
                seq: a.seq,
            })
            .collect())
    }
    async fn open_attitudes() -> Result<(), String> {
        own_identity()?;
        manage::open_page("attitudes").map_err(|error| match error {
            manage::ManageError::Failure(failure) => failure.code,
            manage::ManageError::Refused(_) => "host_refused".into(),
        })
    }
    async fn role_turn(
        ranking: String,
        role: String,
        profile: String,
        lens: Lens,
        pair: Option<String>,
    ) -> Result<String, RoleFailure> {
        own_identity().map_err(|_| RoleFailure::Failed)?;
        let (parent, frame) = frame_for(&ranking).await.map_err(|_| RoleFailure::Failed)?;
        let taker = role_turn_taker(&frame, &role, &profile)?;
        let pair = if let Some(pair) = pair {
            pair
        } else {
            let next = Self::next_pairs(ranking.clone(), lens, taker, 1)
                .await
                .map_err(|_| RoleFailure::Failed)?;
            next.first().ok_or(RoleFailure::NoPair)?.id.clone()
        };
        let (a, b) = known_pair(&ranking, &pair)
            .await
            .map_err(|_| RoleFailure::Failed)?
            .ok_or(RoleFailure::NoPair)?;
        commit_pair_link(&ranking, &a, &b, &pair).map_err(|_| RoleFailure::Failed)?;
        api::role_turn_detailed(&parent.space, &role, &pair, 60_000)
            .await
            .map_err(role_failure)
    }
}
export!(Mod);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn s647_r1_source_strips_exactly_one_prefix() {
        assert_eq!(caller_prior_source("mod: mod: own", "mod"), "mod: own");
        assert_eq!(caller_prior_source("another: own", "mod"), "another: own");
    }

    #[test]
    fn s647_r1_plan_validates_complete_set_before_pair_creation() {
        let mut board = view(2);
        board.prior = "stated".into();
        let prior = |subject: &str, source: &str| AgentPrior {
            subject: subject.into(),
            per_mille: 500,
            label: "middle".into(),
            source: source.into(),
        };
        let pref = |a: &str, b: &str, choice: &str| AgentPreference {
            a: a.into(),
            b: b.into(),
            choice: choice.into(),
            basis: "opinion".into(),
        };
        let plan = |board: &Snapshot, ps, fs| plan_agent_set(board, "mod", ps, fs);
        assert!(
            matches!(plan(&board, vec![prior("e00", "s"); 1025], vec![]), Err(e) if e == "list_too_large")
        );
        assert!(
            matches!(plan(&board, vec![prior("e00", "s"), prior("e00", "s")], vec![]), Err(e) if e == "duplicate_entry")
        );
        assert!(
            matches!(plan(&board, vec![], vec![pref("e00", "e01", "a"), pref("e01", "e00", "b")]), Err(e) if e == "duplicate_entry")
        );
        let (_, pairs) = plan(&board, vec![], vec![pref("e01", "e00", "a")]).unwrap();
        assert_eq!(
            pairs,
            vec![("e00".into(), "e01".into(), "b".into(), "opinion".into())]
        );
        assert!(
            matches!(plan(&board, vec![prior("e02", "s")], vec![]), Err(e) if e == "entry_missing")
        );
        assert!(
            matches!(plan(&board, vec![], vec![pref("e00", "e02", "a")]), Err(e) if e == "entry_missing")
        );
        assert!(
            matches!(plan(&board, vec![prior("e00", " ")], vec![]), Err(e) if e == "source_required")
        );
        assert!(
            matches!(plan(&board, vec![prior("e00", &"x".repeat(4100))], vec![]), Err(e) if e == "value_too_large")
        );
        board.prior = "tiers".into();
        assert!(
            matches!(plan(&board, vec![prior("e00", "s")], vec![]), Err(e) if e == "prior_not_stated")
        );
    }

    struct ResetHostIdentity(Result<&'static str, ()>);
    impl Drop for ResetHostIdentity {
        fn drop(&mut self) {
            TEST_HOST_IDENTITY.with(|host| {
                let _ = host.replace(self.0);
            });
        }
    }

    fn with_host_identity<T>(value: Result<&'static str, ()>, test: impl FnOnce() -> T) -> T {
        let reset = ResetHostIdentity(TEST_HOST_IDENTITY.with(|host| host.replace(value)));
        let result = test();
        drop(reset);
        result
    }

    #[test]
    fn s650_publisher_host_read_and_turn_taker_match_role_voice() {
        with_host_identity(Ok("pub/ranking"), || {
            assert_eq!(own_identity(), Ok("pub/ranking"));
            assert_eq!(
                owned_kind(own_identity().unwrap(), "ranking.prefer"),
                "pub/ranking#ranking.prefer"
            );
            let frame = Frame {
                comparer_profiles: vec!["careful".into()],
                ..frame()
            };
            assert_eq!(
                role_turn_taker(&frame, "comparer-careful", "careful").unwrap(),
                enabled_role_voice(&frame, "pub/ranking", "comparer-careful", "careful").unwrap()
            );
        });
    }

    #[test]
    fn s650_failed_host_read_refuses_public_call() {
        with_host_identity(Err(()), || {
            let mut future = Box::pin(Mod::open_attitudes());
            let mut context = std::task::Context::from_waker(std::task::Waker::noop());
            assert_eq!(
                std::future::Future::poll(future.as_mut(), &mut context),
                std::task::Poll::Ready(Err("self_identity_unavailable".into()))
            );
        });
    }

    #[test]
    fn s647_r0b_f_agt_8_bulk_calls_refuse_before_caller_or_c1_read() {
        with_host_identity(Err(()), || {
            let mut context = std::task::Context::from_waker(std::task::Waker::noop());
            let mut replace = Box::pin(Mod::replace_agent_set("missing".into(), vec![], vec![]));
            assert!(matches!(
                std::future::Future::poll(replace.as_mut(), &mut context),
                std::task::Poll::Ready(Err(error)) if error == "self_identity_unavailable"
            ));
            let mut read = Box::pin(Mod::agent_set("missing".into()));
            assert!(matches!(
                std::future::Future::poll(read.as_mut(), &mut context),
                std::task::Poll::Ready(Err(error)) if error == "self_identity_unavailable"
            ));
        });
    }

    #[test]
    fn ac1_s650_publisher_names_and_local_compatibility() {
        assert_eq!(
            owned_kind("publisher/ranking", "ranking.prefer"),
            "publisher/ranking#ranking.prefer"
        );
        assert_eq!(
            owned_role_voice("publisher/ranking", "comparer", "careful"),
            "agent:publisher/ranking/comparer-careful/careful"
        );
        assert_eq!(owned_kind("local/ranking", "ranking.prefer"), PREFER);
    }

    #[test]
    fn ac1_s650_page_prior_source_uses_installed_name() {
        assert_eq!(page_source("local/ranking"), "ranking page");
        assert_eq!(page_source("publisher/ranking"), "publisher/ranking page");
    }

    #[test]
    fn ac2_s650_role_voice_only_for_frame_enabled_role_and_profile() {
        // F-API-1: another mod reads the frame-enabled comparer voice without building it.
        let frame = Frame {
            comparer_profiles: vec!["careful".into()],
            judge_profiles: vec!["craft".into()],
            ..frame()
        };
        assert_eq!(
            enabled_role_voice(&frame, "pub/ranking", "comparer-careful", "careful"),
            Ok("agent:pub/ranking/comparer-careful/careful".into())
        );
        assert_eq!(
            enabled_role_voice(&frame, "pub/ranking", "judge-craft", "craft"),
            Ok("agent:pub/ranking/judge-craft/craft".into())
        );
        assert_eq!(
            enabled_role_voice(&frame, "pub/ranking", "comparer-fast", "fast"),
            Err("role_not_in_frame".into())
        );
        assert_eq!(
            enabled_role_voice(&frame, "pub/ranking", "judge-careful", "careful"),
            Err("role_not_in_frame".into())
        );
    }

    #[test]
    fn s635_2_excluded_top_entries_do_not_empty_refinement() {
        let mut view = view(30);
        let excluded: BTreeSet<String> = (0..20).map(|i| format!("e{i:02}")).collect();
        let mut turn = 0;
        let mut vote = |view: &mut Snapshot, a: String, b: String| {
            let id = format!("pair-{turn}");
            view.pairs.insert(id.clone(), (a, b));
            view.attitudes
                .push(attitude(&format!("vote-{turn}"), &id, "self", "self", "a"));
            turn += 1;
        };
        for i in 0..20 {
            for j in 20..30 {
                vote(&mut view, format!("e{i:02}"), format!("e{j:02}"));
            }
        }
        loop {
            let prefs = preferences(&view, &lens());
            let offered = worklist_excluding(
                &view,
                &prefs,
                &Priors::default(),
                "self",
                &BTreeSet::new(),
                100,
                &excluded,
            );
            let Some((_, a, b, cover)) = offered.first().cloned() else {
                break;
            };
            if !cover {
                break;
            }
            vote(&mut view, a, b);
        }
        let prefs = preferences(&view, &lens());
        let offered = worklist_excluding(
            &view,
            &prefs,
            &Priors::default(),
            "self",
            &BTreeSet::new(),
            100,
            &excluded,
        );
        assert!(!offered.is_empty(), "the remaining ten get refining pairs");
        assert!(offered.iter().all(|(_, _, _, cover)| !cover));
    }

    #[test]
    fn s635_r1_worklist_caps_a_large_cover_offer_at_one_hundred() {
        let view = view(30);
        let offered = worklist_excluding(
            &view,
            &preferences(&view, &lens()),
            &Priors::default(),
            "self",
            &BTreeSet::new(),
            500,
            &BTreeSet::new(),
        );
        assert_eq!(offered.len(), 100); // F-WRK-1: the cap is exercised, not merely an upper bound.
        assert!(offered.iter().all(|(_, _, _, cover)| *cover));
    }

    #[test]
    fn s635_r2_review_exclusion_skips_the_review_question() {
        let mut view = view(3);
        view.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        view.attitudes
            .push(attitude("person", "p", "self", "self", "a"));
        for i in 0..5 {
            view.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p",
                &format!("agent-{i}"),
                &format!("agent:{i}"),
                "b",
            ));
        }
        let mut people_first = lens();
        people_first.voices.push("people-first".into());
        let prefs = preferences(&view, &people_first);
        let offers = planned_pairs(
            &view,
            &prefs,
            &people_first,
            "self",
            &BTreeSet::new(),
            100,
            &BTreeSet::new(),
        );
        assert!(
            offers
                .iter()
                .any(|offer| offer.need == "review" && offer.a == "e00" && offer.b == "e01")
        );
        let excluded = BTreeSet::from(["e00".into()]);
        let offers = planned_pairs(
            &view,
            &prefs,
            &people_first,
            "self",
            &BTreeSet::new(),
            100,
            &excluded,
        );
        assert!(
            offers
                .iter()
                .all(|offer| offer.a != "e00" && offer.b != "e00")
        ); // F-WRK-2
        assert!(offers.iter().all(|offer| offer.need != "review"));
    }

    #[test]
    fn s643_people_first_pin_review_is_not_offered_twice() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        for i in 0..40 {
            v.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p",
                &format!("agent-{i}"),
                &format!("agent:{i}"),
                "b",
            ));
        }
        let mut pin = on_entry("pin", "n00", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        v.attitudes.push(pin);
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let prefs = preferences(&v, &pf);
        let offers = planned_pairs(
            &v,
            &prefs,
            &pf,
            "self",
            &BTreeSet::new(),
            100,
            &BTreeSet::new(),
        );
        let pairs: Vec<_> = offers
            .iter()
            .map(|o| (o.a.as_str(), o.b.as_str(), o.need))
            .collect();
        assert_eq!(pairs, vec![("e00", "e01", "review")]); // F-PF-4, F-WRK-1: one offer per pair
    }

    #[test]
    fn s643_r1_f1_1_f1_8_view_version_marks_each_page_change_kind() {
        let index = json!({
            "rankings": {"r": {"space": "s", "title": "Board"}},
            "entries": {"r": {"item": {"id": "entry", "title": "Alpha", "body": "Body"}}},
            "pairs": {"r": {"item|other": "pair"}}
        });
        let base = page_view_mark(&index, "r", "s", &[], &[], &[]).unwrap();
        let assert_board_changed =
            |mark: String| assert_ne!(base.split(':').nth(1), mark.split(':').nth(1));
        let mut frame_index = index.clone();
        frame_index["rankings"]["r"]["title"] = json!("Edited");
        assert_ne!(
            base,
            page_view_mark(&frame_index, "r", "s", &[], &[], &[]).unwrap()
        );
        assert_board_changed(page_view_mark(&frame_index, "r", "s", &[], &[], &[]).unwrap());
        let mut entry = index.clone();
        entry["entries"]["r"]["item"]["body"] = json!("Edited");
        assert_ne!(
            base,
            page_view_mark(&entry, "r", "s", &[], &[], &[]).unwrap()
        );
        assert_board_changed(page_view_mark(&entry, "r", "s", &[], &[], &[]).unwrap());
        let mut sidebar = index.clone();
        sidebar["rankings"]["other"] = json!({"space": "s", "title": "Another"});
        let sidebar_frame = on_entry(
            "frame:other",
            "other",
            FRAME,
            "self",
            &serde_json::to_vec(&frame_json(&frame(), "none")).unwrap(),
            1,
        );
        assert_ne!(
            base,
            page_view_mark(&sidebar, "r", "s", &[sidebar_frame], &[], &[]).unwrap()
        );
        for (kind, subject, value) in [
            (FRAME, "r", b"frame".as_slice()),
            (INCLUDE, "entry", b"in"),
            (PREFER, "pair", b"a"),
            (TIER, "entry", b"S"),
            (PRIOR, "entry", b"prior"),
            (PIN, "entry", b"in"),
        ] {
            let row = on_entry("new", subject, kind, "self", value, 2);
            let mark = page_view_mark(&index, "r", "s", &[row], &[], &[]).unwrap();
            assert_ne!(base, mark, "{kind}");
            assert_board_changed(mark);
        }
        let mut draft = on_entry("draft", "pair", PREFER, "self", b"b", 3);
        draft.state = "draft".into();
        let mark = page_view_mark(&index, "r", "s", &[], &[draft], &[]).unwrap();
        assert_ne!(base, mark);
        assert_board_changed(mark);
        let mark = page_view_mark(&index, "r", "s", &[], &[], &[PRIOR.into()]).unwrap();
        assert_ne!(base, mark);
        assert_board_changed(mark);
    }

    #[test]
    fn s643_r2_p2_2_view_version_ignores_sibling_work_but_marks_sidebar_changes() {
        let index = json!({
            "rankings": {"r": {"space": "s"}, "other": {"space": "s"}},
            "entries": {"r": {"one": {"id": "entry:r", "title": "One", "body": ""}},
                "other": {"two": {"id": "entry:other", "title": "Two", "body": ""}}},
            "pairs": {"r": {"one|two": "pair:r"}, "other": {"one|two": "pair:other"}}
        });
        assert!(sidebar_subjects(&index, "other").contains("entry:other"));
        assert!(!sidebar_subjects(&index, "other").contains("pair:other"));
        let frame_value = serde_json::to_vec(&frame_json(&frame(), "none")).unwrap();
        let own_frame = on_entry("frame:r", "r", FRAME, "self", &frame_value, 1);
        let other_frame = on_entry("frame:other", "other", FRAME, "self", &frame_value, 1);
        let base_rows = vec![own_frame.clone(), other_frame.clone()];
        let mark = |ranking: &str, rows: &[api::Attitude], drafts: &[api::Attitude]| {
            page_view_mark(&index, ranking, "s", rows, drafts, &[]).unwrap()
        };
        let r_base = mark("r", &base_rows, &[]);
        let other_base = mark("other", &base_rows, &[]);
        let other_prefer = on_entry("pref:other", "pair:other", PREFER, "self", b"a", 2);
        let own_prefer = on_entry("pref:r", "pair:r", PREFER, "self", b"b", 2);
        let with_other = vec![own_frame.clone(), other_frame.clone(), other_prefer.clone()];
        assert_eq!(r_base, mark("r", &with_other, &[]));
        assert_ne!(other_base, mark("other", &with_other, &[]));
        let with_own = vec![own_frame.clone(), other_frame.clone(), own_prefer.clone()];
        assert_ne!(r_base, mark("r", &with_own, &[]));
        assert_eq!(other_base, mark("other", &with_own, &[]));
        let mut other_draft = other_prefer;
        other_draft.state = "draft".into();
        assert_eq!(r_base, mark("r", &base_rows, &[other_draft]));
        let mut changed_frame = frame();
        changed_frame.title = "Renamed".into();
        let renamed = on_entry(
            "frame:other:new",
            "other",
            FRAME,
            "self",
            &serde_json::to_vec(&frame_json(&changed_frame, "none")).unwrap(),
            2,
        );
        assert_ne!(
            r_base,
            mark("r", &[own_frame.clone(), other_frame.clone(), renamed], &[])
        );
        let included = on_entry("include:other", "entry:other", INCLUDE, "self", b"in", 2);
        assert_ne!(r_base, mark("r", &[own_frame, other_frame, included], &[]));
    }

    #[test]
    fn s644_3_ac1_f_api_1_page_subject_scope_keeps_sibling_pairs_out() {
        let index = json!({
            "rankings": {"r": {"space": "s"}, "other": {"space": "s"}, "elsewhere": {"space": "t"}},
            "entries": {"r": {"a": {"id": "entry:r"}}, "other": {"b": {"id": "entry:other"}}, "elsewhere": {"c": {"id": "entry:elsewhere"}}},
            "pairs": {"r": {"p": "pair:r"}, "other": {"p": "pair:other"}}
        });
        let selected = page_view_subjects(&index, "r", "s", false);
        assert_eq!(
            selected,
            BTreeSet::from(["r".into(), "entry:r".into(), "pair:r".into()])
        );
        let whole = page_view_subjects(&index, "r", "s", true);
        assert!(whole.contains("other") && whole.contains("entry:other"));
        assert!(!whole.contains("pair:other") && !whole.contains("entry:elsewhere"));
        let frame_value = serde_json::to_vec(&frame_json(&frame(), "none")).unwrap();
        let own = on_entry("own", "r", FRAME, "self", &frame_value, 1);
        let sibling = on_entry("sibling", "other", FRAME, "self", &frame_value, 2);
        let base =
            page_view_mark(&index, "r", "s", &[own.clone(), sibling.clone()], &[], &[]).unwrap();
        let mut renamed = frame();
        renamed.title = "Renamed".into();
        let sibling_new = on_entry(
            "sibling-new",
            "other",
            FRAME,
            "self",
            &serde_json::to_vec(&frame_json(&renamed, "none")).unwrap(),
            3,
        );
        let after =
            page_view_mark(&index, "r", "s", &[own, sibling, sibling_new], &[], &[]).unwrap();
        assert_ne!(base, after);
        assert_eq!(base.split(':').nth(1), after.split(':').nth(1));
    }

    #[test]
    fn s635_r2_review_plus_cover_share_the_one_hundred_pair_cap() {
        let mut view = view(30);
        view.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        view.attitudes
            .push(attitude("person", "p", "self", "self", "a"));
        for i in 0..5 {
            view.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p",
                &format!("agent-{i}"),
                &format!("agent:{i}"),
                "b",
            ));
        }
        let mut people_first = lens();
        people_first.voices.push("people-first".into());
        let prefs = preferences(&view, &people_first);
        let offers = planned_pairs(
            &view,
            &prefs,
            &people_first,
            "self",
            &BTreeSet::new(),
            500,
            &BTreeSet::new(),
        );
        assert_eq!(offers.len(), 100); // F-API-1: one review plus ordinary pairs respect the method cap.
        assert_eq!(offers[0].need, "review");
        assert!(offers.iter().skip(1).any(|offer| offer.need == "cover"));
    }

    #[test]
    fn s635_r1_cover_needs_two_answers_for_each_entry() {
        let mut view = view(4);
        for (i, (a, b)) in [("e00", "e01"), ("e02", "e03")].into_iter().enumerate() {
            let id = format!("pair-{i}");
            view.pairs.insert(id.clone(), (a.into(), b.into()));
            view.attitudes
                .push(attitude(&format!("vote-{i}"), &id, "self", "self", "a"));
        }
        let offered = worklist_excluding(
            &view,
            &preferences(&view, &lens()),
            &Priors::default(),
            "self",
            &BTreeSet::new(),
            100,
            &BTreeSet::new(),
        );
        assert!(!offered.is_empty());
        assert!(
            offered
                .iter()
                .all(|(priority, _, _, cover)| *cover && *priority == 9998)
        ); // F-WRK-1
    }

    #[test]
    fn s635_2_ac1_f_wrk_2_excluded_entries_do_not_hold_cover_phase() {
        // F-WRK-2, F-API-1: thirty entries with twenty finished still reach refinement.
        let mut view = view(30);
        let excluded: BTreeSet<String> = (0..20).map(|i| format!("e{i:02}")).collect();
        let mut saw_refining = false;
        for turn in 0..50 {
            let prefs = preferences(&view, &lens());
            let offered = worklist_excluding(
                &view,
                &prefs,
                &Priors::default(),
                "self",
                &BTreeSet::new(),
                200,
                &excluded,
            );
            assert!(offered.len() <= 100);
            assert!(
                offered
                    .iter()
                    .all(|(_, a, b, _)| !excluded.contains(a) && !excluded.contains(b))
            );
            let Some((_, a, b, cover)) = offered.first() else {
                break;
            };
            if !cover {
                saw_refining = true;
                break;
            }
            let id = format!("pair-{turn}");
            view.pairs.insert(id.clone(), (a.clone(), b.clone()));
            view.attitudes
                .push(attitude(&format!("vote-{turn}"), &id, "self", "self", "a"));
        }
        assert!(
            saw_refining,
            "active entries must leave cover after two comparisons each"
        );
    }

    #[test]
    fn s617_2_ac1_optional_storage_failure_holds_changed_marker() {
        let empty = || Ok(Vec::new());
        assert!(matches!(
            space_read(empty(), [empty(), empty(), empty()]),
            SpaceRead::Ready(_)
        ));
        for failed in 0..3 {
            let mut optional = [empty(), empty(), empty()];
            optional[failed] = Err("storage_failed".into());
            assert!(matches!(space_read(empty(), optional), SpaceRead::Failed));
        }
        assert!(matches!(
            space_read(empty(), [Err("not_granted".into()), empty(), empty()]),
            SpaceRead::Ready(_)
        ));
        let tier = attitude("t1", "n01", "self", "self", "x");
        assert!(matches!(
            space_read(empty(), [Ok(vec![tier]), Err("not_granted".into()), empty()]),
            SpaceRead::Ready(rows) if rows.len() == 1 && rows[0].id == "t1"
        ));
        assert!(matches!(
            space_read(Err("not_granted".into()), [empty(), empty(), empty()]),
            SpaceRead::Unreadable
        ));
        assert!(matches!(
            space_read(Err("storage_failed".into()), [empty(), empty(), empty()]),
            SpaceRead::Failed
        ));
    }

    #[test]
    fn s617_1_ac1_mod_cannot_claim_personal_self_reads() {
        assert_eq!(authorize_self_read("self", "page"), Ok(()));
        assert_eq!(authorize_self_read("self", "agent:review-tools"), Ok(()));
        assert_eq!(
            authorize_self_read("self", "agent:"),
            Err("self_read_unavailable".into())
        );
        assert_eq!(
            authorize_self_read("self", "mod:other"),
            Err("self_read_unavailable".into())
        );
        assert_eq!(
            authorize_self_read("self", ""),
            Err("self_read_unavailable".into())
        );
        assert_eq!(authorize_self_read("item:1", "mod:other"), Ok(()));
    }

    #[test]
    fn d1_1_crossed_entry_does_not_sink_below_unrelated_entries() {
        let mut v = view(16);
        for (k, (x, y, val)) in [
            ("e06", "e07", "a"),
            ("e06", "e08", "a"),
            ("e04", "e15", "b"),
        ]
        .into_iter()
        .enumerate()
        {
            let pair = format!("p{k}");
            v.pairs.insert(pair.clone(), (x.into(), y.into()));
            v.attitudes
                .push(attitude(&pair, &pair, "self", "self", val));
        }
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        assert_eq!(
            &people_first_ids(&v, &base)[..7],
            ["e00", "e01", "e02", "e03", "e15", "e04", "e05"]
        );
    }
    #[test]
    fn regress_s599_ninth_drag_keeps_earlier_winners_raised() {
        let mut v = view(31);
        let drags = [
            (4, 2),
            (9, 6),
            (13, 11),
            (18, 14),
            (22, 20),
            (26, 24),
            (29, 27),
            (16, 1),
            (30, 2),
        ];
        for (k, (winner, crossed)) in drags.iter().enumerate() {
            let pair = format!("p{k}");
            v.pairs.insert(
                pair.clone(),
                (format!("e{winner:02}"), format!("e{crossed:02}")),
            );
            v.attitudes
                .push(attitude(&format!("r{k}"), &pair, "self", "self", "a"));
        }
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        let order = people_first_ids(&v, &base);
        let at = |id: &str| order.iter().position(|x| x == id);
        for (winner, crossed) in drags {
            assert!(
                at(&format!("e{winner:02}")) < at(&format!("e{crossed:02}")),
                "{order:?}"
            );
        }
        assert_eq!(order[..3], ["e00", "e16", "e01"], "{order:?}");
        assert!(at("e01") < at("e03"), "crossed e01 sank: {order:?}");
    }
    #[test]
    fn regress_s599_ninth_drag_shifted_ten_keeps_crossed_entries() {
        let mut v = view(41);
        let drags = [
            (14, 12),
            (19, 16),
            (23, 21),
            (28, 24),
            (32, 30),
            (36, 34),
            (39, 37),
            (26, 11),
            (40, 12),
        ];
        for (k, (winner, crossed)) in drags.iter().enumerate() {
            let pair = format!("p{k}");
            v.pairs.insert(
                pair.clone(),
                (format!("e{winner:02}"), format!("e{crossed:02}")),
            );
            v.attitudes
                .push(attitude(&format!("r{k}"), &pair, "self", "self", "a"));
        }
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        let order = people_first_ids(&v, &base);
        let at = |id: &str| order.iter().position(|x| x == id);
        assert_eq!(order[10..13], ["e10", "e26", "e11"], "{order:?}");
        assert!(at("e11") < at("e13"), "crossed e11 sank: {order:?}");
    }

    #[test]
    fn s617_3_ac1_ninth_drag_shifted_twenty_keeps_crossed_entries() {
        let mut v = view(51);
        let drags = [
            (24, 22),
            (29, 26),
            (33, 31),
            (38, 34),
            (42, 40),
            (46, 44),
            (49, 47),
            (36, 21),
            (50, 22),
        ];
        for (k, (winner, crossed)) in drags.iter().enumerate() {
            let pair = format!("p{k}");
            v.pairs.insert(
                pair.clone(),
                (format!("e{winner:02}"), format!("e{crossed:02}")),
            );
            v.attitudes
                .push(attitude(&format!("r{k}"), &pair, "self", "self", "a"));
        }
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        let order = people_first_ids(&v, &base);
        let at = |id: &str| order.iter().position(|x| x == id);
        assert_eq!(order[20..23], ["e20", "e36", "e21"], "{order:?}");
        assert!(at("e21") < at("e23"), "crossed e21 sank: {order:?}");
        for (winner, crossed) in drags {
            assert!(
                at(&format!("e{winner:02}")) < at(&format!("e{crossed:02}")),
                "{order:?}"
            );
        }
    }

    #[test]
    fn adv_s599_pin_uses_lens_filters() {
        let mut v = view(3);
        let mut pin = on_entry("pin", "n02", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        v.attitudes.push(pin);
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let first = |view: &Snapshot, lens: &Lens| {
            lens_lines(view, &preferences(view, lens), &Priors::default(), 1, lens)[0]
                .subject
                .clone()
        };
        assert_eq!(first(&v, &pf), "e02");
        v.frame.muted_voices.push("self".into());
        assert_eq!(first(&v, &pf), "e00");
        v.frame.muted_voices.clear();
        pf.basis = "assessments".into();
        assert_eq!(first(&v, &pf), "e00");
        pf.basis = "both".into();
        pf.voices.push("agents".into());
        assert_eq!(first(&v, &pf), "e00");
        pf.voices.pop();
        v.attitudes[0].basis = "assessment".into();
        assert_eq!(first(&v, &pf), "e00");
    }
    #[test]
    fn regress_s599_four_drags_thirty_entries_bounded() {
        let n = 30;
        let mut prerequisites = vec![BTreeSet::new(); n];
        for (winner, loser) in [(29, 2), (28, 3), (27, 4), (26, 5)] {
            prerequisites[loser].insert(winner);
        }
        let mut remaining: BTreeSet<usize> = (0..n).collect();
        let mut incumbent = Vec::new();
        while let Some(&next) = remaining
            .iter()
            .find(|i| prerequisites[**i].iter().all(|p| !remaining.contains(p)))
        {
            remaining.remove(&next);
            incumbent.push(next);
        }
        let started = std::time::Instant::now();
        let order = min_inversion_order(&prerequisites, incumbent);
        assert_eq!(order.len(), n);
        assert!(started.elapsed() < std::time::Duration::from_millis(500));
    }

    #[test]
    fn s499_af5_order_and_scores_match_origin_main_fixture() {
        // AF5: the same fixture on origin/main (bfb4427) yielded these exact rows.
        let mut view = view(3);
        view.pairs
            .insert("p01".into(), ("e00".into(), "e01".into()));
        view.pairs
            .insert("p12".into(), ("e01".into(), "e02".into()));
        view.attitudes
            .push(attitude("a", "p01", "alice", "self", "a"));
        view.attitudes
            .push(attitude("b", "p12", "bob", "self", "b"));
        let votes = preferences(&view, &lens());
        let actual: Vec<_> = rows(&view, &votes, &Priors::default())
            .into_iter()
            .map(|row| (row.subject, row.strength_milli, row.score_milli))
            .collect();
        assert_eq!(
            actual,
            [
                ("e00".into(), 1837, 647),
                ("e02".into(), 1837, 647),
                ("e01".into(), 296, 229)
            ]
        );
    }

    fn lens() -> Lens {
        Lens {
            voices: vec![],
            basis: "both".into(),
            weights: vec![],
        }
    }
    fn frame() -> Frame {
        Frame {
            title: "Films".into(),
            criterion: "Better?".into(),
            open: true,
            top_k: 2,
            comparer_profiles: vec![],
            judge_profiles: vec![],
            judge_voices: vec![],
            muted_voices: vec![],
            archived: false,
        }
    }
    fn attitude(id: &str, pair: &str, author: &str, voice: &str, value: &str) -> api::Attitude {
        api::Attitude {
            id: id.into(),
            space: "s".into(),
            author: author.into(),
            voice: voice.into(),
            subject: pair.into(),
            kind: PREFER.into(),
            value: value.as_bytes().into(),
            basis: "opinion".into(),
            prov: api::Provenance {
                capability: "ranking".into(),
                space: "s".into(),
                source: "test".into(),
            },
            seq: 1,
            state: "stated".into(),
        }
    }
    fn view(n: usize) -> Snapshot {
        let entries = (0..n)
            .map(|i| (format!("e{i:02}"), format!("Film {i:02}"), String::new()))
            .collect();
        Snapshot {
            frame: frame(),
            prior: "none".into(),
            entry_ids: (0..n)
                .map(|i| (format!("n{i:02}"), format!("e{i:02}")))
                .collect(),
            entries,
            pairs: BTreeMap::new(),
            attitudes: vec![],
        }
    }
    #[test]
    fn ac1_f_pf_1_one_relation_preserves_other_entries() {
        // F-PF-1: the person's relation reverses its endpoints without disturbing the rest.
        let mut v = view(4);
        v.pairs.insert("p".into(), ("e01".into(), "e02".into()));
        v.attitudes.push(attitude("r", "p", "self", "self", "b"));
        let base = vec!["e00", "e01", "e02", "e03"];
        assert_eq!(
            people_first_ids(&v, &base),
            vec!["e00", "e02", "e01", "e03"]
        );
    }
    #[test]
    fn d1_1_dragged_winner_rises_on_equal_moves() {
        let mut v = view(10);
        v.pairs.insert("p".into(), ("e00".into(), "e09".into()));
        v.attitudes.push(attitude("drag", "p", "self", "self", "b"));
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        assert_eq!(people_first_ids(&v, &base)[0], "e09");
    }
    #[test]
    fn adv_s599_unenabled_assessment_constrains() {
        let mut v = view(3);
        v.pairs.insert("p01".into(), ("e00".into(), "e01".into()));
        for i in 0..4 {
            v.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p01",
                "agent",
                &format!("agent:{i}"),
                "a",
            ));
        }
        let mut person = attitude("person", "p01", "self", "self", "b");
        person.basis = "assessment".into();
        v.attitudes.push(person);
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let ordered: Vec<_> = lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 2, &pf)
            .into_iter()
            .map(|line| line.subject)
            .collect();
        assert_eq!(ordered, vec!["e00", "e01", "e02"]);
        v.attitudes.last_mut().unwrap().basis = "opinion".into();
        v.frame.muted_voices.push("self".into());
        let muted: Vec<_> = lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 2, &pf)
            .into_iter()
            .map(|line| line.subject)
            .collect();
        assert_eq!(muted, vec!["e00", "e01", "e02"]);
    }
    #[test]
    fn ac1_f_pf_1_sixty_three_and_hundred_entries_keep_every_relation_and_pin() {
        for n in [63, 100] {
            let mut v = view(n);
            let mut required = Vec::new();
            for i in [n - 1, n - 2, n - 3, n - 4] {
                let pair = format!("p{i}");
                v.pairs
                    .insert(pair.clone(), ("e00".into(), format!("e{i:02}")));
                v.attitudes
                    .push(attitude(&pair, &pair, "self", "self", "b"));
                required.push(format!("e{i:02}"));
            }
            for i in [n - 1, n - 2] {
                let mut pin = on_entry(
                    &format!("pin{i}"),
                    &format!("n{i:02}"),
                    PIN,
                    "self",
                    b"in",
                    1,
                );
                pin.voice = "self".into();
                v.attitudes.push(pin);
            }
            let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
            let order = people_first_ids(&v, &base);
            assert_eq!(order.len(), n);
            for winner in &required {
                assert!(
                    order.iter().position(|id| id == winner)
                        < order.iter().position(|id| id == "e00")
                );
            }
            assert!(order[..2].contains(&format!("e{:02}", n - 1)));
            assert!(order[..2].contains(&format!("e{:02}", n - 2)));
        }
    }
    #[test]
    fn ac2_f_pf_2_pins_keep_the_persons_order_among_themselves() {
        let mut v = view(4);
        for (id, entry) in [("pin1", "n01"), ("pin3", "n03")] {
            let mut pin = on_entry(id, entry, PIN, "self", b"in", 1);
            pin.voice = "self".into();
            v.attitudes.push(pin);
        }
        let base = vec!["e00", "e01", "e02", "e03"];
        assert_eq!(
            people_first_ids(&v, &base),
            vec!["e01", "e03", "e00", "e02"]
        );
        v.pairs.insert("p13".into(), ("e01".into(), "e03".into()));
        v.attitudes.push(attitude("r", "p13", "self", "self", "b"));
        assert_eq!(
            people_first_ids(&v, &base),
            vec!["e03", "e01", "e00", "e02"]
        );
        let mut unpin = on_entry("unpin3", "n03", PIN, "self", b"out", 2);
        unpin.voice = "self".into();
        v.attitudes.push(unpin);
        assert_eq!(
            people_first_ids(&v, &base),
            vec!["e01", "e00", "e02", "e03"]
        );
    }
    #[test]
    fn ac1_f_pf_1_lens_moves_only_the_reversed_pair() {
        // F-PF-1 / F-PF-3: the same public order, top and standings line order uses the selector.
        let mut v = view(3);
        for (pair, a, b) in [
            ("p01", "e00", "e01"),
            ("p02", "e00", "e02"),
            ("p12", "e01", "e02"),
        ] {
            v.pairs.insert(pair.into(), (a.into(), b.into()));
            v.attitudes.push(attitude(
                &format!("agent-{pair}"),
                pair,
                "agent",
                "agent:one",
                "a",
            ));
        }
        v.attitudes
            .push(attitude("person", "p01", "self", "self", "b"));
        let normal = lens();
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let normal_prefs = preferences(&v, &normal);
        let base: Vec<_> = lens_lines(&v, &normal_prefs, &Priors::default(), 2, &normal)
            .into_iter()
            .map(|line| line.subject)
            .collect();
        let pf_prefs = preferences(&v, &pf);
        let changed_lines = lens_lines(&v, &pf_prefs, &Priors::default(), 1, &pf);
        let changed: Vec<_> = changed_lines
            .iter()
            .map(|line| line.subject.clone())
            .collect();
        assert_eq!(base, vec!["e00", "e01", "e02"]);
        assert_eq!(changed, vec!["e01", "e00", "e02"]);
        assert_eq!(changed_lines[1].certainty, "");
        let mut only_person = view(2);
        only_person
            .pairs
            .insert("p".into(), ("e00".into(), "e01".into()));
        only_person
            .attitudes
            .push(attitude("person", "p", "self", "self", "b"));
        let constrained = lens_lines(
            &only_person,
            &preferences(&only_person, &pf),
            &Priors::default(),
            1,
            &pf,
        );
        assert_eq!(constrained[0].subject, "e01");
        assert!(constrained.iter().all(|line| line.strength.is_none()));
        assert!(
            constrained[0]
                .places
                .iter()
                .any(|place| place.voice == "self" && place.place == 1)
        );
    }
    #[test]
    fn ac1_f_pf_1_large_board_uses_minimum_moves() {
        // F-PF-1: the earliest-available extension would cost five inversions;
        // moving the two constrained entries together costs four.
        let mut v = view(17);
        v.pairs.insert("p01".into(), ("e00".into(), "e01".into()));
        v.pairs.insert("p13".into(), ("e01".into(), "e03".into()));
        v.attitudes.push(attitude("r1", "p01", "self", "self", "b"));
        v.attitudes.push(attitude("r2", "p13", "self", "self", "b"));
        let base: Vec<_> = v.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        let order = people_first_ids(&v, &base);
        assert!(order.iter().position(|id| id == "e03") < order.iter().position(|id| id == "e01"));
        assert!(order.iter().position(|id| id == "e01") < order.iter().position(|id| id == "e00"));
        let positions: BTreeMap<_, _> = order
            .iter()
            .enumerate()
            .map(|(i, id)| (id.as_str(), i))
            .collect();
        let moves = (0..base.len())
            .flat_map(|i| (i + 1..base.len()).map(move |j| (i, j)))
            .filter(|&(i, j)| positions[base[i]] > positions[base[j]])
            .count();
        assert_eq!(moves, 4);
    }
    #[test]
    fn ac2_f_pf_2_pin_survives_new_entry_and_retraction() {
        // F-PF-2: a current self pin leads even when another entry is added later.
        let mut v = view(4);
        let mut pin = on_entry("pin", "n02", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        v.attitudes.push(pin);
        let base = vec!["e00", "e01", "e02", "e03"];
        assert_eq!(people_first_ids(&v, &base)[0], "e02");
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let pinned = lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 1, &pf);
        assert_eq!(pinned[0].subject, "e02");
        assert!(pinned[0].fused.is_none() && pinned[0].certainty == "sure");
        v.attitudes.clear();
        assert_eq!(people_first_ids(&v, &base), base);
        let mut wide = view(65);
        let mut pin = on_entry("wide-pin", "n64", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        wide.attitudes.push(pin);
        let wide_base: Vec<_> = wide.entries.iter().map(|(id, _, _)| id.as_str()).collect();
        assert_eq!(people_first_ids(&wide, &wide_base)[0], "e64");
    }
    #[test]
    fn ac3_f_pf_3_arrival_order_is_irrelevant() {
        // F-PF-3: arrival sequence and the attitude vector order cannot affect the result.
        let mut v = view(4);
        v.pairs.insert("p01".into(), ("e00".into(), "e01".into()));
        v.pairs.insert("p23".into(), ("e02".into(), "e03".into()));
        v.attitudes.push(attitude("r1", "p01", "self", "self", "b"));
        v.attitudes.push(attitude("r2", "p23", "self", "self", "b"));
        let base = vec!["e00", "e01", "e02", "e03"];
        let first = people_first_ids(&v, &base);
        v.attitudes.reverse();
        assert_eq!(people_first_ids(&v, &base), first);
    }
    #[test]
    fn ac3_f_pf_3_transitive_relations_fix_top_place() {
        // F-PF-3: A>B and B>C fix A's place without a direct A>C statement.
        let mut v = view(3);
        v.pairs.insert("p01".into(), ("e00".into(), "e01".into()));
        v.pairs.insert("p12".into(), ("e01".into(), "e02".into()));
        v.attitudes.push(attitude("r1", "p01", "self", "self", "a"));
        v.attitudes.push(attitude("r2", "p12", "self", "self", "a"));
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let ordered = lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 1, &pf);
        assert_eq!(ordered[0].subject, "e00");
        assert_eq!(ordered[0].certainty, "sure");
    }
    #[test]
    fn ac3_f_pf_3_conflicting_people_mark_split_deterministically() {
        // F-PF-3: two people's conflicting relations yield a stable order and split entries.
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("alice", "p", "self", "self", "a"));
        v.attitudes.push(attitude("bob", "p", "bob", "self", "b"));
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let read =
            |view: &Snapshot| lens_lines(view, &preferences(view, &pf), &Priors::default(), 2, &pf);
        let first = read(&v);
        assert!(first.iter().all(|line| line.split));
        v.attitudes.reverse();
        let second = read(&v);
        assert_eq!(
            first.iter().map(|line| &line.subject).collect::<Vec<_>>(),
            second.iter().map(|line| &line.subject).collect::<Vec<_>>()
        );
    }
    #[test]
    fn ac4_f_pf_4_confident_agent_conflict_offers_relation() {
        // F-PF-4: the person's relation remains current and becomes a review question.
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("person", "p", "self", "self", "a"));
        for i in 0..40 {
            v.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p",
                &format!("agent-{i}"),
                &format!("agent:{i}"),
                "b",
            ));
        }
        let prefs = preferences(&v, &lens());
        assert_eq!(
            review_questions(&v, &prefs, &Priors::default(), &lens()),
            vec![("e00".into(), "e01".into(), "relation")]
        );
        assert_eq!(people_first_ids(&v, &["e01", "e00"]), vec!["e00", "e01"]);
        v.attitudes.retain(|a| a.id != "person");
        assert!(
            review_questions(&v, &preferences(&v, &lens()), &Priors::default(), &lens()).is_empty()
        );
        let mut pin = on_entry("pin", "n00", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        v.attitudes.push(pin);
        assert_eq!(
            review_questions(&v, &preferences(&v, &lens()), &Priors::default(), &lens()),
            vec![("e00".into(), "e01".into(), "pin")]
        );
        let mut no_agents = view(2);
        no_agents
            .pairs
            .insert("p".into(), ("e00".into(), "e01".into()));
        no_agents
            .attitudes
            .push(attitude("person", "p", "self", "self", "a"));
        let mut stated = Priors::default();
        stated.values.insert(
            "e00".into(),
            PriorInfo {
                value: 0.0,
                ..PriorInfo::default()
            },
        );
        stated.values.insert(
            "e01".into(),
            PriorInfo {
                value: 1.0,
                ..PriorInfo::default()
            },
        );
        assert!(
            review_questions(
                &no_agents,
                &preferences(&no_agents, &lens()),
                &stated,
                &lens()
            )
            .is_empty()
        );
    }
    #[test]
    fn p3_1_muted_pin_is_neither_sure_nor_reviewed() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        for i in 0..40 {
            v.attitudes.push(attitude(
                &format!("agent-{i}"),
                "p",
                &format!("agent-{i}"),
                &format!("agent:{i}"),
                "b",
            ));
        }
        let mut pin = on_entry("pin", "n00", PIN, "self", b"in", 1);
        pin.voice = "self".into();
        v.attitudes.push(pin);
        let mut pf = lens();
        pf.voices.push("people-first".into());
        let check = |view: &Snapshot| {
            let prefs = preferences(view, &pf);
            let pinned = lens_lines(view, &prefs, &Priors::default(), 1, &pf)
                .into_iter()
                .find(|line| line.subject == "e00")
                .unwrap();
            (
                pinned.certainty,
                review_questions(view, &prefs, &Priors::default(), &pf),
            )
        };
        let (certainty, questions) = check(&v);
        assert_eq!(certainty, "sure");
        assert_eq!(questions, vec![("e00".into(), "e01".into(), "pin")]);
        v.frame.muted_voices.push("self".into());
        let (certainty, questions) = check(&v);
        assert_ne!(certainty, "sure");
        assert!(questions.is_empty());
        v.frame.muted_voices.clear();
        let (certainty, questions) = check(&v);
        assert_eq!(certainty, "sure");
        assert_eq!(questions, vec![("e00".into(), "e01".into(), "pin")]);
    }

    #[test]
    fn f1_2_unknown_entries_block_certainty() {
        let mut v = view(15);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&v, &lens());
        assert_eq!(lines(&v, &prefs, &Priors::default(), 5).len(), 15);
        assert_eq!(rows(&v, &prefs, &Priors::default()).len(), 2);
        assert_eq!(top_rows(&v, &prefs, &Priors::default(), 5).len(), 2);
        assert!(
            top_rows(&v, &prefs, &Priors::default(), 5)
                .iter()
                .all(|row| row.certainty == "likely")
        );
    }
    #[test]
    fn f1_8_zero_weight_excludes_everywhere() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let mut l = lens();
        l.weights.push(exports::mods::ranking::api::VoiceWeight {
            voice: "self".into(),
            milli: 0,
        });
        assert!(preferences(&v, &l).is_empty());
        assert!(
            rows(&v, &preferences(&v, &l), &Priors::default())
                .iter()
                .all(|row| row.comparisons == 0)
        );
    }
    #[test]
    fn f1_1_three_authors_and_105_pairs_reduce_without_reads() {
        let mut v = view(15);
        for a in 0..15 {
            for b in a + 1..15 {
                let pair = format!("p{a:02}-{b:02}");
                v.pairs
                    .insert(pair.clone(), (format!("e{a:02}"), format!("e{b:02}")));
                for (author, choice) in [("fay", "a"), ("careful", "b"), ("quick", "a")] {
                    v.attitudes.push(attitude(
                        &format!("{pair}-{author}"),
                        &pair,
                        author,
                        &format!("agent:{author}"),
                        choice,
                    ));
                }
            }
        }
        assert_eq!(v.attitudes.len(), 315);
        let prefs = preferences(&v, &lens());
        assert_eq!(prefs.len(), 315);
        assert_eq!(rows(&v, &prefs, &Priors::default()).len(), 15);
        assert_eq!(top_rows(&v, &prefs, &Priors::default(), 5).len(), 5);
    }
    #[test]
    fn f1_7_remove_restore_and_cover_then_compare() {
        // F-RNK-6, F-WRK-1: this test checks the named behavior in its assertions below.
        let mut v = view(4);
        let empty = preferences(&v, &lens());
        let first = worklist(&v, &empty, &Priors::default(), "self", &BTreeSet::new(), 1);
        assert_eq!(first[0].0, 10_000);
        assert!(first[0].3);
        v.entries.pop();
        assert_eq!(lines(&v, &empty, &Priors::default(), 0).len(), 3);
        v.entries
            .push(("e03".into(), "Film 03".into(), String::new()));
        for (i, (a, b)) in [(0, 1), (1, 2), (2, 3), (0, 3)].into_iter().enumerate() {
            let pair = format!("p{i}");
            v.pairs
                .insert(pair.clone(), (format!("e{a:02}"), format!("e{b:02}")));
            v.attitudes
                .push(attitude(&format!("a{i}"), &pair, "self", "self", "a"));
        }
        let prefs = preferences(&v, &lens());
        // F-RNK-6: removing an entry excludes its preferences; adding it back restores them.
        assert_eq!(prefs.len(), 4);
        let removed = v.entries.pop();
        assert_eq!(
            preferences(&v, &lens()).len(),
            2,
            "a removed entry's preferences stop counting"
        );
        v.entries.extend(removed);
        assert_eq!(
            preferences(&v, &lens()).len(),
            4,
            "and count again when it is added back"
        );
        let next = worklist(&v, &prefs, &Priors::default(), "self", &BTreeSet::new(), 2);
        assert_eq!(next.len(), 2);
        assert!(
            next.iter()
                .all(|(priority, _, _, cover)| !cover && *priority <= 1000)
        );
    }
    #[test]
    fn f1_7_pooled_weights_and_own_scores() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("a", "p", "alice", "agent:alice", "a"));
        v.attitudes
            .push(attitude("b", "p", "bob", "agent:bob", "b"));
        let mut l = lens();
        l.weights.push(exports::mods::ranking::api::VoiceWeight {
            voice: "agent:alice".into(),
            milli: 2000,
        });
        let prefs = preferences(&v, &l);
        let ranking = rows(&v, &prefs, &Priors::default());
        assert_eq!(ranking[0].subject, "e00");
        assert_eq!(ranking[0].comparisons, 2);
        assert!(
            fit::own_score(fit::fit(&[prefs[0].1.clone()])["e00"])
                > fit::own_score(fit::fit(&[prefs[1].1.clone()])["e00"])
        );
    }

    #[test]
    fn f_ord_4_own_order_uses_only_the_named_author_and_numbers_places() {
        // F-ORD-4: each author's own fit excludes another author's preferences.
        let mut v = view(3);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.pairs.insert("q".into(), ("e01".into(), "e02".into()));
        v.attitudes
            .push(attitude("alice-1", "p", "alice", "agent:alice", "a"));
        v.attitudes
            .push(attitude("alice-2", "q", "alice", "agent:alice", "a"));
        v.attitudes
            .push(attitude("bob-1", "p", "bob", "agent:bob", "b"));
        let own = own_rows(&v, &lens(), "agent:alice");
        assert_eq!(
            own.iter()
                .map(|row| row.subject.as_str())
                .collect::<Vec<_>>(),
            ["e00", "e01", "e02"]
        );
        assert_eq!(
            own.iter().map(|row| row.place).collect::<Vec<_>>(),
            [1, 2, 3]
        );
        assert!(
            own.iter()
                .all(|row| (1000..=9000).contains(&row.own_score_milli))
        );
    }
    fn on_entry(
        id: &str,
        entry: &str,
        kind: &str,
        voice: &str,
        value: &[u8],
        seq: u64,
    ) -> api::Attitude {
        api::Attitude {
            subject: entry.into(),
            kind: kind.into(),
            value: value.into(),
            seq,
            ..attitude(id, entry, "self", voice, "")
        }
    }
    fn stated(per_mille: u32, label: &str) -> Vec<u8> {
        serde_json::to_vec(&json!({"per_mille": per_mille, "label": label})).unwrap_or_default()
    }
    #[test]
    fn ac4_tiers_weighted_mean_of_newest_per_voice() {
        // F-PRF-4: this test checks the named behavior in its assertions below.
        let mut v = view(3);
        v.prior = "tiers".into();
        v.attitudes.extend([
            on_entry("t1", "n00", TIER, "self", b"F", 1),
            on_entry("t2", "n00", TIER, "self", b"S", 2),
            on_entry("t3", "n00", TIER, "agent:x", b"C", 3),
            on_entry("t4", "n01", TIER, "self", b"A", 4),
            on_entry("p1", "n02", PRIOR, "self", &stated(900, "ignored"), 5),
        ]);
        let mut l = lens();
        l.weights.push(exports::mods::ranking::api::VoiceWeight {
            voice: "agent:x".into(),
            milli: 2000,
        });
        let counted = priors(&v, &l);
        // Newest S (6) at weight 1 and C (3) at weight 2: mean 4, over 6.
        let first = &counted.values["e00"];
        assert!((first.value - 4.0 / 6.0).abs() < 1e-12);
        assert_eq!(first.label, "B");
        assert_eq!(counted.tiers["e00"].len(), 2);
        assert!((counted.values["e01"].value - 5.0 / 6.0).abs() < 1e-12);
        assert!(
            !counted.values.contains_key("e02"),
            "a stated prior is not a tier"
        );
        v.entries.remove(1);
        assert!(
            !priors(&v, &l).values.contains_key("e01"),
            "removed entries"
        );
    }
    #[test]
    fn r1_f1_1_one_author_never_replaces_another_authors_tier() {
        let mut v = view(1);
        v.prior = "tiers".into();
        let mut alice = on_entry("t1", "n00", TIER, "self", b"F", 1);
        alice.author = "alice".into();
        let mut bob = on_entry("t2", "n00", TIER, "self", b"S", 2);
        bob.author = "bob".into();
        v.attitudes.extend([alice, bob]);
        let counted = priors(&v, &lens());
        // Current state is per author and voice (attitudes): F (0) and S (6) both count.
        assert!((counted.values["e00"].value - 0.5).abs() < 1e-12);
        assert_eq!(counted.tiers["e00"].len(), 2);
    }
    #[test]
    fn ac4_stated_counts_only_the_creator_and_the_chosen_prior() {
        // F-PRF-6: this test checks the named behavior in its assertions below.
        let mut v = view(2);
        let value =
            json!({"per_mille": 700, "label": "crash log", "source": "local/consumer: crash.log"});
        let mut from_mod = on_entry("p1", "n00", PRIOR, "self", value.to_string().as_bytes(), 1);
        from_mod.prov.source = "agent-assisted:d:1".into();
        v.attitudes.extend([
            from_mod,
            on_entry("p2", "n01", PRIOR, "agent:x", &stated(900, "agent"), 2),
            on_entry("t1", "n01", TIER, "self", b"S", 3),
        ]);
        v.attitudes[1].author = "agent:x".into();
        assert!(
            priors(&v, &lens()).values.is_empty(),
            "prior none counts nothing"
        );
        v.prior = "stated".into();
        let counted = priors(&v, &lens());
        assert_eq!(counted.values.len(), 1);
        let info = &counted.values["e00"];
        assert!((info.value - 0.7).abs() < 1e-12);
        assert_eq!(
            (info.label.as_str(), info.source.as_str()),
            ("crash log", "local/consumer: crash.log")
        );
    }
    #[test]
    fn adv_s627_non_creator_prior_counts() {
        let mut v = view(1);
        v.prior = "stated".into();
        let mut bob = on_entry("b", "n00", PRIOR, "self", &stated(990, "bob says"), 1);
        bob.author = "bob".into();
        v.attitudes.push(bob);
        assert!(priors(&v, &lens()).values.is_empty());
        v.attitudes.push(on_entry(
            "a",
            "n00",
            PRIOR,
            "agent:x",
            &stated(100, "agent"),
            2,
        ));
        let mut people_first = lens();
        people_first.voices.push("people-first".into());
        assert!((priors(&v, &people_first).values["e00"].value - 0.1).abs() < 1e-12);
    }
    #[test]
    fn s627_r1_direct_caller_refuses_toolset_and_page_agent_voice() {
        assert_eq!(direct_caller("self", "page", "local/ranking"), Ok(None));
        assert_eq!(
            direct_caller("agent", "page", "local/ranking"),
            Err("invalid_voice".into())
        );
        assert_eq!(
            direct_caller("self", "agent:probe", "local/probe"),
            Err("external_voice_unavailable".into())
        );
        assert_eq!(
            direct_caller("agent", "mod:probe", "local/probe"),
            Ok(Some("local/probe".into()))
        );
    }
    #[test]
    fn s627_ac1_agent_priors_combine_and_person_prior_overrides_under_people_first() {
        // F-PRF-6: agent priors mean under both; the creator's own prior wins under people first.
        let mut v = view(1);
        v.prior = "stated".into();
        v.attitudes.extend([
            on_entry("a", "n00", PRIOR, "agent:a", &stated(200, "low"), 1),
            on_entry("b", "n00", PRIOR, "agent:b", &stated(800, "high"), 2),
        ]);
        assert!((priors(&v, &lens()).values["e00"].value - 0.5).abs() < 1e-12);
        let mut people_first = lens();
        people_first.voices.push("people-first".into());
        assert!((priors(&v, &people_first).values["e00"].value - 0.5).abs() < 1e-12);
        v.attitudes
            .push(on_entry("p", "n00", PRIOR, "self", &stated(900, "mine"), 3));
        assert!((priors(&v, &people_first).values["e00"].value - 0.9).abs() < 1e-12);
        assert_eq!(priors(&v, &people_first).values["e00"].label, "mine");
        v.attitudes.push(on_entry(
            "late",
            "n00",
            PRIOR,
            "agent:c",
            &stated(100, "late agent"),
            4,
        ));
        assert!((priors(&v, &people_first).values["e00"].value - 0.9).abs() < 1e-12);
        let mut people = lens();
        people.voices.push("people".into());
        assert!((priors(&v, &people).values["e00"].value - 0.9).abs() < 1e-12);
    }
    #[test]
    fn s627_ac2_agent_pin_shapes_agent_base_but_person_relation_wins() {
        // F-AGT-7, F-PF-2: a current agent pin moves the agent base; a person relation wins in people first.
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("agent", "p", "self", "agent:a", "a"));
        v.attitudes
            .push(on_entry("pin", "n01", PIN, "agent:a", b"in", 2));
        let mut agents = lens();
        agents.voices.push("agents".into());
        assert_eq!(
            lens_lines(
                &v,
                &preferences(&v, &agents),
                &Priors::default(),
                0,
                &agents
            )[0]
            .subject,
            "e01"
        );
        let mut pf = lens();
        pf.voices.push("people-first".into());
        assert_eq!(
            lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 0, &pf)[0].subject,
            "e01"
        );
        v.attitudes
            .push(attitude("person", "p", "self", "self", "a"));
        assert_eq!(
            lens_lines(&v, &preferences(&v, &pf), &Priors::default(), 0, &pf)[0].subject,
            "e00"
        );
        let mut person_pin_only = view(2);
        person_pin_only
            .pairs
            .insert("p".into(), ("e00".into(), "e01".into()));
        person_pin_only
            .attitudes
            .push(attitude("fit", "p", "self", "agent:a", "a"));
        person_pin_only
            .attitudes
            .push(on_entry("self-pin", "n01", PIN, "self", b"in", 2));
        assert_eq!(
            lens_lines(
                &person_pin_only,
                &preferences(&person_pin_only, &agents),
                &Priors::default(),
                0,
                &agents
            )[0]
            .subject,
            "e00"
        );
        v.attitudes
            .push(on_entry("unpin", "n01", PIN, "agent:a", b"out", 3));
        assert_eq!(
            lens_lines(
                &v,
                &preferences(&v, &agents),
                &Priors::default(),
                0,
                &agents
            )[0]
            .subject,
            "e00"
        );
    }
    #[test]
    fn regress_s627_one_agent_voice_lens_counts_that_agents_pin() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("agent", "p", "self", "agent:a", "a"));
        v.attitudes
            .push(on_entry("pin", "n01", PIN, "agent:a", b"in", 2));
        let mut one = lens();
        one.voices.push("agent:a".into());
        assert_eq!(
            lens_lines(&v, &preferences(&v, &one), &Priors::default(), 0, &one)[0].subject,
            "e01",
            "a lens naming agent:a ignores agent:a's current pin"
        );
        let mut unnamed = lens();
        assert_eq!(
            lens_lines(
                &v,
                &preferences(&v, &unnamed),
                &Priors::default(),
                0,
                &unnamed
            )[0]
            .subject,
            "e00"
        );
        unnamed.voices.push("agent:b".into());
        assert_eq!(
            lens_lines(
                &v,
                &preferences(&v, &unnamed),
                &Priors::default(),
                0,
                &unnamed
            )[0]
            .subject,
            "e00"
        );
        let mut other_pin = view(2);
        other_pin
            .pairs
            .insert("p".into(), ("e00".into(), "e01".into()));
        other_pin
            .attitudes
            .push(attitude("agent", "p", "self", "agent:a", "a"));
        other_pin
            .attitudes
            .push(on_entry("other-pin", "n01", PIN, "agent:b", b"in", 2));
        other_pin
            .attitudes
            .push(on_entry("person-pin", "n01", PIN, "self", b"in", 3));
        assert_eq!(
            lens_lines(
                &other_pin,
                &preferences(&other_pin, &one),
                &Priors::default(),
                0,
                &one
            )[0]
            .subject,
            "e00",
            "another agent or a person cannot pin this agent's order"
        );
        v.attitudes
            .push(on_entry("unpin", "n01", PIN, "agent:a", b"out", 3));
        assert_eq!(
            lens_lines(&v, &preferences(&v, &one), &Priors::default(), 0, &one)[0].subject,
            "e00",
            "the agent's current out value stops its pin"
        );
    }
    #[test]
    fn ac5_prior_none_keeps_s249_numbers_and_tiers_flip_the_order() {
        let mut v = view(3);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&v, &lens());
        let strengths = fit::fit(&prefs.iter().map(|p| p.1.clone()).collect::<Vec<_>>());
        let plain = rows(&v, &prefs, &priors(&v, &lens()));
        assert_eq!(plain[0].subject, "e00");
        assert_eq!(
            plain[0].score_milli,
            (strengths["e00"] / (1.0 + strengths["e00"]) * 1000.0).round() as u32
        );
        assert_eq!(plain.len(), 2, "an entry with no signal has no place (#21)");
        v.prior = "tiers".into();
        v.attitudes.extend([
            on_entry("t1", "n00", TIER, "self", b"F", 2),
            on_entry("t2", "n01", TIER, "self", b"S", 3),
        ]);
        let counted = priors(&v, &lens());
        let fused = lines(&v, &prefs, &counted, 0);
        assert_eq!(fused[0].subject, "e01");
        let expected = 0.7 + 0.3 * fuse::pref(strengths["e01"]);
        assert!((fused[0].fused.unwrap_or_default() - expected).abs() < 1e-12);
        assert_eq!(fused[2].subject, "e02", "no signal comes last");
        assert_eq!(fused[2].fused, None);
        let shown = standing(lines(&v, &prefs, &counted, 1).remove(0));
        assert_eq!(shown.tier_label, fuse::label(expected));
        assert_eq!(shown.prior_label, "S");
        assert_eq!(shown.prior_milli, Some(1000));
    }
    #[test]
    fn ac6_prior_makes_top_sure_and_unknown_blocks_it() {
        let mut v = view(3);
        v.prior = "stated".into();
        v.attitudes.extend([
            on_entry("p0", "n00", PRIOR, "self", &stated(1000, "high"), 1),
            on_entry("p1", "n01", PRIOR, "self", &stated(0, "low"), 2),
        ]);
        let counted = priors(&v, &lens());
        let unknown = lines(&v, &[], &counted, 1);
        assert_eq!(unknown[0].certainty, "likely", "e02 has neither signal");
        v.attitudes
            .push(on_entry("p2", "n02", PRIOR, "self", &stated(0, "low"), 3));
        let counted = priors(&v, &lens());
        let top = top_rows(&v, &[], &counted, 1);
        assert_eq!(
            (top[0].subject.as_str(), top[0].certainty.as_str()),
            ("e00", "sure")
        );
        let all = lines(&v, &[], &counted, 1);
        assert_eq!(all[1].certainty, "", "outside the k");
        let band = all[0].band.unwrap_or_default();
        assert!(band.0 < 1.0 && (band.1 - 1.0).abs() < 1e-12);
    }
    #[test]
    fn r3_unscored_ids_sort_by_number() {
        let mut ids = ["n:12", "n:3", "n:x", "m:20"];
        ids.sort_by(|a, b| by_id(a, b));
        assert_eq!(ids, ["m:20", "n:x", "n:3", "n:12"]);
    }
    #[test]
    fn ac7_places_list_each_voice_with_place_and_tier() {
        let mut v = view(2);
        v.prior = "tiers".into();
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "b"));
        v.attitudes
            .push(on_entry("t", "n00", TIER, "agent:x", b"D", 2));
        let prefs = preferences(&v, &lens());
        let found = lines(&v, &prefs, &priors(&v, &lens()), 0);
        let first = found.iter().find(|l| l.subject == "e00").map(|l| &l.places);
        let voices: Vec<_> = first
            .into_iter()
            .flatten()
            .map(|p| (p.voice.as_str(), p.place, p.tier.as_str()))
            .collect();
        assert_eq!(voices, [("agent:x", 0, "D"), ("self", 2, "")]);
    }

    #[test]
    fn s276_ac1_ac2_the_page_and_the_opener_govern_no_one_else() {
        assert!(may_govern("page", "page", Some("local/triage")));
        assert!(may_govern("page", "page", None));
        assert!(may_govern(
            "mod:triage",
            "local/triage",
            Some("local/triage")
        ));
        assert!(may_govern("agent:a", "agent:a", Some("agent:a")));
        assert!(!may_govern(
            "mod:other",
            "local/other",
            Some("local/triage")
        ));
        assert!(!may_govern("mod:other", "local/other", Some("page")));
        assert!(!may_govern("mod:other", "local/other", None));
        // A ranking stored before S276 names its opener as creator.
        assert_eq!(opener(&json!({"creator":"page"})), Some("page"));
        assert_eq!(
            opener(&json!({"creator":"self","opener":"local/triage"})),
            Some("local/triage")
        );
    }

    #[test]
    fn s276_ac5_open_again_returns_the_same_ranking_only_on_an_exact_match() {
        let index = json!({"rankings": {
            "r:1": {"space":"s","creator":"self","opener":"local/triage"},
            "r:2": {"space":"s","creator":"page"},
            "r:3": {"space":"t","creator":"self","opener":"local/triage"},
        }});
        let wanted = normalized(&frame());
        let stored: BTreeMap<String, Value> = ["r:1", "r:2", "r:3"]
            .into_iter()
            .map(|id| (id.to_string(), wanted.clone()))
            .collect();
        assert_eq!(
            reopened(&index, "s", "local/triage", &wanted, &stored),
            Some("r:1")
        );
        assert_eq!(reopened(&index, "s", "page", &wanted, &stored), Some("r:2"));
        assert_eq!(
            reopened(&index, "t", "local/triage", &wanted, &stored),
            Some("r:3")
        );
        assert_eq!(reopened(&index, "s", "local/other", &wanted, &stored), None);
        assert_eq!(
            reopened(&index, "u", "local/triage", &wanted, &stored),
            None
        );
        let mut other = frame();
        other.top_k = 3;
        assert_eq!(
            reopened(&index, "s", "local/triage", &normalized(&other), &stored),
            None
        );
        let mut archived = stored.clone();
        let mut gone = frame();
        gone.archived = true;
        archived.insert("r:1".into(), normalized(&gone));
        assert_eq!(
            reopened(&index, "s", "local/triage", &wanted, &archived),
            None
        );
        // Top-k 0 reads as five, as a stored frame does.
        let mut zero = frame();
        zero.top_k = 0;
        let mut five = frame();
        five.top_k = 5;
        assert_eq!(normalized(&zero), normalized(&five));
    }

    #[test]
    fn s276_2_ac1_only_placed_entries_have_a_row() {
        let mut v = view(3);
        let empty = preferences(&v, &lens());
        assert!(rows(&v, &empty, &Priors::default()).is_empty());
        assert!(top_rows(&v, &empty, &Priors::default(), 2).is_empty());
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&v, &lens());
        let placed = |rows: Vec<Row>| rows.into_iter().map(|r| r.subject).collect::<Vec<_>>();
        assert_eq!(placed(rows(&v, &prefs, &Priors::default())), ["e00", "e01"]);
        assert_eq!(
            placed(top_rows(&v, &prefs, &Priors::default(), 3)),
            ["e00", "e01"]
        );
        let all: Vec<_> = lines(&v, &prefs, &Priors::default(), 3)
            .into_iter()
            .map(standing)
            .collect();
        assert_eq!(all.len(), 3);
        assert_eq!(all[2].subject, "e02");
        assert_eq!(all[2].fused_milli, None);
        assert_eq!(all[2].certainty, "");
        let k1 = lines(&v, &prefs, &Priors::default(), 1);
        assert_eq!(
            k1[0].certainty, "likely",
            "an unplaced entry outside k blocks sure"
        );
    }

    #[test]
    fn s378_r1_ac1_mark_tracks_entry_inclusion_but_not_unrelated_subjects() {
        let index = json!({
            "entries": {"r": {"item": {"id": "entry"}}},
            "pairs": {"r": {"item|other": "pair"}}
        });
        let subjects = ranking_subjects(&index, "r");
        assert_eq!(
            subjects,
            BTreeSet::from(["r".into(), "entry".into(), "pair".into()])
        );
        let empty = ranking_mark(&[], &subjects);
        let mut inclusion = attitude("include", "entry", "self", "self", "in");
        inclusion.seq = 5;
        let changed = ranking_mark(&[inclusion.clone()], &subjects);
        assert_ne!(changed, empty);
        let mut unrelated = attitude("other", "another-ranking", "self", "self", "in");
        unrelated.seq = 6;
        assert_eq!(ranking_mark(&[inclusion, unrelated], &subjects), changed);
    }

    #[test]
    fn s276_2_ac2_order_mark_is_a_set_mark() {
        let mark = |s: &[u64]| order_mark(s.iter().copied());
        assert_eq!(mark(&[3, 7, 9]), mark(&[9, 3, 7]));
        assert_ne!(mark(&[3, 7, 9]), mark(&[3, 7]));
    }

    #[test]
    fn s594_ac1_scopes_to_changed_known_spaces_and_recovers_full_walk() {
        let known: BTreeSet<String> = (0..17).map(|i| format!("space-{i}")).collect();
        let changed = host_api::ChangeSet {
            marker: "next".into(),
            spaces: vec!["space-4".into(), "unknown".into()],
            reread_all: false,
        };
        assert_eq!(
            selected_spaces(&known, Some(&changed)),
            BTreeSet::from(["space-4".into()])
        );
        assert_eq!(selected_spaces(&known, None), known);
        assert_eq!(
            selected_spaces(
                &known,
                Some(&host_api::ChangeSet {
                    reread_all: true,
                    ..changed
                })
            ),
            BTreeSet::from(["space-4".into()])
        );
    }

    #[test]
    fn s594_ac3_corrupt_index_cannot_advance_changed_marker() {
        assert!(event_index(Some(b"not json".to_vec())).is_none());
        assert!(event_index(Some(b"{}".to_vec())).is_none());
        assert!(event_index(None).is_some());
        assert!(event_index(Some(br#"{"rankings":{}}"#.to_vec())).is_some());
    }

    #[test]
    fn s594_ac2_unapproved_optional_priors_do_not_block_preference_events() {
        assert!(optional_prior_unavailable("not_granted"));
        assert!(optional_prior_unavailable("not_declared"));
        assert!(!optional_prior_unavailable("state_unavailable"));
        assert!(!optional_prior_unavailable("corrupt_store"));
    }

    #[test]
    fn s617_2_ac2_pure_post_await_index_plan_sees_new_pair() {
        // The handler started before the pair was indexed. C1-SP returned after
        // the index and its attitude changed, so the post-await index must see it.
        let before = json!({"rankings":{"r":{"space":"s"}},"pairs":{"r":{}}});
        let after = json!({"rankings":{"r":{"space":"s"}},"pairs":{"r":{"a|b":"p"}}});
        let set = host_api::ChangeSet {
            marker: "after-pair".into(),
            spaces: vec!["s".into()],
            reread_all: false,
        };
        let reads = BTreeMap::from([(
            "s".into(),
            SpaceRead::Ready(vec![attitude("new", "p", "alice", "self", "a")]),
        )]);
        let seen = BTreeMap::from([(
            "r".into(),
            Some(ranking_mark(&[], &ranking_subjects(&before, "r"))),
        )]);
        let stale = plan_changed(&before, Some(&set), &reads, &seen);
        assert!(stale.emits.is_empty());
        assert_eq!(
            marker_if_index_unchanged(&before, &after, stale.marker),
            None
        );
        let fresh = plan_changed(&after, Some(&set), &reads, &seen);
        assert_eq!(fresh.emits.len(), 1);
        assert_eq!(fresh.emits[0].0, "r");
        assert_eq!(fresh.marker.as_deref(), Some("after-pair"));
    }

    #[test]
    fn s594_r1_f13_coalesced_and_recovery_match_full_walk() {
        let index = json!({"rankings":{"r":{"space":"s"},"q":{"space":"t"}},
            "pairs":{"r":{"a|b":"p"},"q":{"c|d":"z"}}});
        let mut first = attitude("a", "p", "alice", "self", "a");
        first.seq = 5;
        let mut second = attitude("b", "p", "bob", "self", "b");
        second.seq = 8;
        let reads = BTreeMap::from([
            ("s".into(), SpaceRead::Ready(vec![first, second])),
            (
                "t".into(),
                SpaceRead::Ready(vec![attitude("c", "z", "alice", "self", "a")]),
            ),
        ]);
        let seen = BTreeMap::new();
        let failed_c1 = plan_changed(&index, None, &reads, &seen);
        assert_eq!(
            selected_spaces(&known_spaces(&index), None),
            BTreeSet::from(["s".into(), "t".into()])
        );
        assert_eq!(failed_c1.emits.len(), 2);
        assert_eq!(failed_c1.marker, None);
        let old_marker = host_api::ChangeSet {
            marker: "new".into(),
            spaces: vec!["s".into(), "t".into()],
            reread_all: true,
        };
        let recovered = plan_changed(&index, Some(&old_marker), &reads, &seen);
        assert_eq!(
            selected_spaces(&known_spaces(&index), Some(&old_marker)),
            BTreeSet::from(["s".into(), "t".into()])
        );
        assert_eq!(recovered.emits, failed_c1.emits);
        assert_eq!(recovered.marker.as_deref(), Some("new"));
    }

    #[test]
    fn s594_r1_f13_unreadable_or_failed_space_never_advances_wrong_marker() {
        let index = json!({"rankings":{"r":{"space":"s"},"hidden":{"space":"u"}}});
        let set = host_api::ChangeSet {
            marker: "next".into(),
            spaces: vec!["s".into()],
            reread_all: false,
        };
        let seen = BTreeMap::new();
        let ready = BTreeMap::from([("s".into(), SpaceRead::Ready(vec![]))]);
        let scoped = plan_changed(&index, Some(&set), &ready, &seen);
        assert_eq!(
            selected_spaces(&known_spaces(&index), Some(&set)),
            BTreeSet::from(["s".into()])
        );
        assert!(scoped.emits.iter().all(|(id, _)| id != "hidden"));
        assert_eq!(scoped.marker.as_deref(), Some("next"));
        let failed = plan_changed(
            &index,
            Some(&set),
            &BTreeMap::from([("s".into(), SpaceRead::Failed)]),
            &seen,
        );
        assert_eq!(failed.marker, None);
        let partial_grant = plan_changed(
            &index,
            Some(&set),
            &BTreeMap::from([("s".into(), SpaceRead::Unreadable)]),
            &seen,
        );
        assert_eq!(partial_grant.marker.as_deref(), Some("next"));
        assert!(partial_grant.emits.is_empty());
    }

    #[test]
    fn s594_r1_f13_lost_or_malformed_marker_requests_full_recovery() {
        assert_eq!(marker_request(None), None);
        // A UTF-8 marker is opaque to ranking; C1-SP sees malformed text and
        // answers reread-all without ranking guessing its format.
        assert_eq!(
            marker_request(Some(b"not-json".to_vec())),
            Some("not-json".into())
        );
        assert_eq!(marker_request(Some(vec![0xff])), None);
        let valid = br#"{"version":1,"spaces":{}}"#.to_vec();
        assert_eq!(
            marker_request(Some(valid.clone())),
            Some(String::from_utf8(valid).unwrap())
        );
        // C1-SP classifies a valid but old marker and answers reread-all;
        // s594_r1_f13_coalesced_and_recovery_match_full_walk checks that path.
    }

    #[test]
    fn s534_session_limit_and_claim_held_keep_their_c1_names() {
        assert!(matches!(
            role_failure(host_api::RoleFailureDetailed::SessionLimit),
            RoleFailure::SessionLimit
        ));
        assert!(matches!(
            role_failure(host_api::RoleFailureDetailed::ClaimHeld),
            RoleFailure::ClaimHeld
        ));
    }

    #[test]
    fn s276_2_ac3_inspect_shows_pending_assessment_drafts() {
        let frame = frame();
        let mut draft = attitude("d", "p", "self", &voice(), "a");
        draft.basis = "assessment".into();
        let by_basis = |basis: &str, pending: bool, attitude: &api::Attitude| {
            let mut l = lens();
            l.basis = basis.into();
            inspected(&l, &frame, "p", attitude, pending)
        };
        assert!(by_basis("both", true, &draft));
        assert!(by_basis("assessments", true, &draft));
        assert!(!by_basis("opinions", true, &draft));
        let mut outsider = attitude("c", "p", "self", "agent:x", "a");
        outsider.basis = "assessment".into();
        assert!(
            !by_basis("both", false, &outsider),
            "a non-judge stays hidden"
        );
        assert!(by_basis(
            "both",
            false,
            &attitude("o", "p", "self", "self", "a")
        ));
    }
    fn weighted(voice: &str, milli: u32) -> exports::mods::ranking::api::VoiceWeight {
        exports::mods::ranking::api::VoiceWeight {
            voice: voice.into(),
            milli,
        }
    }

    #[test]
    fn s276_5_p2_1_a_voices_weight_size_scales_its_vote_and_the_order() {
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("a", "p", "alice", "agent:alice", "b"));
        v.attitudes
            .push(attitude("b", "p", "bob", "agent:bob", "a"));
        let mut l = lens();
        l.weights.push(weighted("agent:alice", 3000));
        l.weights.push(weighted("agent:bob", 500));
        let prefs = preferences(&v, &l);
        let weight_of = |id: &str| {
            prefs
                .iter()
                .find(|(a, _)| a.id == id)
                .map(|(_, vote)| vote.weight)
        };
        assert_eq!(weight_of("a"), Some(3.0));
        assert_eq!(weight_of("b"), Some(0.5));
        let order = rows(&v, &prefs, &Priors::default());
        assert_eq!(order[0].subject, "e01", "the heavier voice decides");
        assert_eq!(order[1].subject, "e00");
        let unweighted = preferences(&v, &lens());
        assert!(unweighted.iter().all(|(_, vote)| vote.weight == 1.0));
        let flat = rows(&v, &unweighted, &Priors::default());
        assert_eq!(flat[0].strength_milli, flat[1].strength_milli);
    }

    #[test]
    fn s276_5_p2_1_sure_is_set_only_inside_k_and_only_when_the_band_clears_the_rest() {
        // F-ORD-5: top-k marks sure only when the boundary clears every outside entry.
        let mut v = view(3);
        v.prior = "stated".into();
        v.attitudes.extend([
            on_entry("p0", "n00", PRIOR, "self", &stated(1000, "high"), 1),
            on_entry("p1", "n01", PRIOR, "self", &stated(0, "low"), 2),
            on_entry("p2", "n02", PRIOR, "self", &stated(0, "low"), 3),
        ]);
        let counted = priors(&v, &lens());
        let certainty = |k: u32| {
            lines(&v, &[], &counted, k)
                .into_iter()
                .map(|line| line.certainty)
                .collect::<Vec<_>>()
        };
        assert_eq!(certainty(1), ["sure", "", ""]);
        assert_eq!(certainty(3), ["sure", "likely", "likely"]);
        assert_eq!(certainty(0), ["sure", "likely", ""], "the frame's top 2");
    }

    #[test]
    fn s276_5_p2_1_split_needs_authors_who_disagree_by_two_points() {
        // F-ORD-3: this test checks the named behavior in its assertions below.
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes
            .push(attitude("a", "p", "alice", "agent:alice", "a"));
        v.attitudes
            .push(attitude("b", "p", "bob", "agent:bob", "b"));
        let prefs = preferences(&v, &lens());
        let split = lines(&v, &prefs, &Priors::default(), 0);
        assert!(split.iter().all(|line| line.split), "opposed authors");
        assert!(
            top_rows(&v, &prefs, &Priors::default(), 0)
                .iter()
                .all(|row| row.split)
        );
        v.attitudes[1].value = b"a".to_vec();
        let agreed = preferences(&v, &lens());
        assert!(
            lines(&v, &agreed, &Priors::default(), 0)
                .iter()
                .all(|line| !line.split),
            "agreeing authors"
        );
        let one = preferences(&v, &lens())[..1].to_vec();
        assert!(
            lines(&v, &one, &Priors::default(), 0)
                .iter()
                .all(|line| !line.split),
            "one author cannot split"
        );
    }

    fn include_state(attitudes: &[api::Attitude]) -> Vec<String> {
        let index = json!({
            "entries": {"r": {"s0": {"id": "n0", "title": "T0", "body": "B0"}}},
            "pairs": {"r": {}}
        });
        let mut current = vec![api::Attitude {
            subject: "r".into(),
            kind: FRAME.into(),
            value: br#"{"title":"Films"}"#.to_vec(),
            ..attitude("f", "r", "self", "self", "")
        }];
        current.extend_from_slice(attitudes);
        match snapshot_from(&index, "r", &current) {
            Ok(view) => view.entries.into_iter().map(|(id, _, _)| id).collect(),
            Err(error) => vec![error],
        }
    }

    fn include_mark(id: &str, value: &str, seq: u64) -> api::Attitude {
        api::Attitude {
            subject: "n0".into(),
            kind: INCLUDE.into(),
            value: value.as_bytes().to_vec(),
            seq,
            ..attitude(id, "n0", "self", "self", "")
        }
    }

    #[test]
    fn s276_5_p2_1_snapshot_includes_an_entry_only_while_its_newest_mark_is_in() {
        let (a, b, c) = (
            include_mark("i1", "in", 1),
            include_mark("i2", "out", 2),
            include_mark("i3", "in", 3),
        );
        assert!(include_state(&[]).is_empty(), "no mark, no entry");
        assert_eq!(include_state(std::slice::from_ref(&a)), ["s0"]);
        assert!(include_state(&[a.clone(), b.clone()]).is_empty(), "out");
        assert!(include_state(&[b.clone(), a.clone()]).is_empty(), "by seq");
        assert_eq!(include_state(&[a, b, c.clone()]), ["s0"], "restored");
        assert_eq!(
            include_state(&[c.clone(), include_mark("i2", "out", 2)]),
            ["s0"]
        );
        let other = api::Attitude {
            subject: "n9".into(),
            ..include_mark("i9", "in", 9)
        };
        assert!(include_state(&[other]).is_empty(), "another entry's mark");
        let wrong_kind = api::Attitude {
            kind: PREFER.into(),
            ..include_mark("k", "in", 1)
        };
        assert!(include_state(&[wrong_kind]).is_empty(), "not an include");
    }

    fn cycle() -> (Snapshot, Vec<(api::Attitude, fit::Vote)>) {
        let mut v = view(4);
        // e00 > e01 > e02 > e03 > e00, every pair stored with the smaller id first.
        for (i, (a, b, choice)) in [
            ("e00", "e01", "a"),
            ("e01", "e02", "a"),
            ("e02", "e03", "a"),
            ("e00", "e03", "b"),
        ]
        .into_iter()
        .enumerate()
        {
            let pair = format!("p{i}");
            v.pairs.insert(pair.clone(), (a.into(), b.into()));
            v.attitudes
                .push(attitude(&format!("c{i}"), &pair, "self", "self", choice));
        }
        let prefs = preferences(&v, &lens());
        (v, prefs)
    }

    fn pair(a: &str, b: &str) -> (String, String) {
        (a.into(), b.into())
    }

    #[test]
    fn s276_5_p2_1_compare_priority_golden_for_the_four_cycle() {
        let (mut v, prefs) = cycle();
        let none = BTreeSet::new();
        let open = |v: &Snapshot, prefs: &[(api::Attitude, fit::Vote)]| {
            worklist(v, prefs, &Priors::default(), "self", &none, 2)
        };
        // The cycle fits equal strengths, so p = 1/2 on both open diagonals and
        // 1000 * 4 * p * (1 - p) / (1 + games) is 1000 with no games on them.
        let fresh = vec![
            (1000, "e01".to_string(), "e03".to_string(), false),
            (1000, "e00".to_string(), "e02".to_string(), false),
        ];
        assert_eq!(open(&v, &prefs), fresh);
        // Another voice rates each diagonal a draw: strengths stay equal (symmetry),
        // one game each, so 1000 / (1 + 1) = 500.
        v.pairs.insert("d1".into(), ("e00".into(), "e02".into()));
        v.pairs.insert("d2".into(), ("e01".into(), "e03".into()));
        v.attitudes
            .push(attitude("d1", "d1", "bob", "agent:bob", "equal"));
        v.attitudes
            .push(attitude("d2", "d2", "bob", "agent:bob", "equal"));
        let prefs = preferences(&v, &lens());
        let golden = vec![
            (500, "e01".to_string(), "e03".to_string(), false),
            (500, "e00".to_string(), "e02".to_string(), false),
        ];
        assert_eq!(open(&v, &prefs), golden);
    }

    #[test]
    fn s276_5_p2_1_compare_priority_follows_the_fitted_strengths() {
        // F-WRK-2: this test checks the named behavior in its assertions below.
        let (mut v, _) = cycle();
        v.pairs.insert("d".into(), ("e01".into(), "e03".into()));
        v.attitudes
            .push(attitude("d", "d", "bob", "agent:bob", "a"));
        let prefs = preferences(&v, &lens());
        let strengths = fit::fit(&prefs.iter().map(|p| p.1.clone()).collect::<Vec<_>>());
        let priority = |a: &str, b: &str, games: f64| {
            let p = strengths[a] / (strengths[a] + strengths[b]);
            (1000.0 * 4.0 * p * (1.0 - p) / (1.0 + games)).round() as u32
        };
        let next = worklist(&v, &prefs, &Priors::default(), "self", &BTreeSet::new(), 2);
        let found: BTreeMap<_, _> = next
            .iter()
            .map(|(p, a, b, _)| ((a.as_str(), b.as_str()), *p))
            .collect();
        assert_eq!(found[&("e01", "e03")], priority("e01", "e03", 1.0));
        assert_eq!(found[&("e00", "e02")], priority("e00", "e02", 0.0));
        assert!(priority("e01", "e03", 1.0) < 500, "uneven strengths show");
    }

    #[test]
    fn s276_5_p2_1_worklist_counts_only_the_takers_own_comparisons() {
        let (v, prefs) = cycle();
        let none = BTreeSet::new();
        // Another taker has judged nothing: every entry needs covering.
        let other = worklist(&v, &prefs, &Priors::default(), "agent:x", &none, 100);
        assert_eq!(other.len(), 6, "no pair is judged by this taker");
        assert!(other.iter().all(|(p, _, _, cover)| *cover && *p == 10_000));
        // The taker's own votes cover their pairs and drop them from the list.
        let own = worklist(&v, &prefs, &Priors::default(), "self", &none, 100);
        assert_eq!(own.len(), 2);
        assert!(own.iter().all(|(_, _, _, cover)| !cover));
        // A vote by someone else on an open pair does not hide it from this taker.
        let mut with_other = v.attitudes.clone();
        with_other.push(attitude("z", "p0", "bob", "agent:bob", "a"));
        let mut w = view(4);
        w.pairs = v.pairs.clone();
        w.pairs.insert("pd".into(), ("e00".into(), "e02".into()));
        with_other.push(attitude("z2", "pd", "bob", "agent:bob", "a"));
        w.attitudes = with_other;
        let prefs = preferences(&w, &lens());
        let list = worklist(&w, &prefs, &Priors::default(), "self", &none, 100);
        let pairs: Vec<_> = list
            .iter()
            .map(|(_, a, b, _)| (a.as_str(), b.as_str()))
            .collect();
        assert!(pairs.contains(&("e00", "e02")), "bob's vote is not ours");
        assert!(
            !pairs.contains(&("e00", "e01")),
            "our own vote hides the pair"
        );
    }

    #[test]
    fn s276_5_p2_1_pending_drafts_count_as_the_takers_comparisons_once() {
        let v = view(3);
        let prefs = preferences(&v, &lens());
        let none = BTreeSet::new();
        let cold = worklist(&v, &prefs, &Priors::default(), "self", &none, 100);
        assert_eq!(cold.len(), 3);
        assert!(cold.iter().all(|(p, _, _, cover)| *cover && *p == 10_000));
        // A draft on e00|e01 is judged: the pair leaves the list and both entries count one.
        let drafts = BTreeSet::from([pair("e00", "e01")]);
        let list = worklist(&v, &prefs, &Priors::default(), "self", &drafts, 100);
        let found: Vec<_> = list
            .iter()
            .map(|(p, a, b, _)| (*p, a.as_str(), b.as_str()))
            .collect();
        assert_eq!(
            found,
            [(9_999, "e01", "e02"), (9_999, "e00", "e02")],
            "e00 and e01 count one each; e02 none"
        );
        // A draft duplicating a stated vote of the taker counts once, not twice.
        let (v, prefs) = cycle();
        let dup = BTreeSet::from([pair("e00", "e01")]);
        let list = worklist(&v, &prefs, &Priors::default(), "self", &dup, 100);
        assert_eq!(
            list,
            worklist(&v, &prefs, &Priors::default(), "self", &none, 100)
        );
        // In the cover phase the same duplicate would show as a lower priority.
        let mut w = view(3);
        w.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        w.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&w, &lens());
        let once = worklist(&w, &prefs, &Priors::default(), "self", &dup, 100);
        assert_eq!(
            once,
            worklist(&w, &prefs, &Priors::default(), "self", &none, 100)
        );
        assert_eq!(once[0].0, 9_999);
    }

    #[test]
    fn s276_5_p2_1_cover_priority_falls_with_the_two_counts() {
        let mut v = view(3);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&v, &lens());
        let list = worklist(
            &v,
            &prefs,
            &Priors::default(),
            "self",
            &BTreeSet::new(),
            100,
        );
        let found: Vec<_> = list
            .iter()
            .map(|(p, a, b, _)| (*p, a.as_str(), b.as_str()))
            .collect();
        assert_eq!(found, [(9_999, "e01", "e02"), (9_999, "e00", "e02")]);
        let mut w = view(4);
        w.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        w.pairs.insert("q".into(), ("e00".into(), "e02".into()));
        w.attitudes.push(attitude("a", "p", "self", "self", "a"));
        w.attitudes.push(attitude("b", "q", "self", "self", "a"));
        let prefs = preferences(&w, &lens());
        let list = worklist(
            &w,
            &prefs,
            &Priors::default(),
            "self",
            &BTreeSet::new(),
            100,
        );
        let prios: BTreeMap<_, _> = list
            .iter()
            .map(|(p, a, b, _)| ((a.as_str(), b.as_str()), *p))
            .collect();
        // Counts: e00 2, e01 1, e02 1, e03 0; priority 10000 - (count a + count b).
        assert_eq!(prios[&("e01", "e02")], 9_998);
        assert_eq!(prios[&("e00", "e03")], 9_998);
        assert_eq!(prios[&("e01", "e03")], 9_999);
        assert_eq!(prios[&("e02", "e03")], 9_999);
    }

    fn author_attitude(author: &str, voice: &str) -> api::Attitude {
        attitude("x", "p", author, voice, "a")
    }

    #[test]
    fn s276_5_p2_1_author_matches_the_taker_exactly() {
        assert!(author_matches(&author_attitude("self", "self"), "self"));
        assert!(author_matches(&author_attitude("self", &voice()), "self"));
        assert!(
            author_matches(&author_attitude("someone", &voice()), "self"),
            "the mod's own voice is self"
        );
        assert!(!author_matches(
            &author_attitude("alice", "agent:alice"),
            "self"
        ));
        assert!(!author_matches(
            &author_attitude("self", "agent:alice"),
            "self"
        ));
        assert!(!author_matches(&author_attitude("alice", "self"), "self"));
        assert!(author_matches(
            &author_attitude("alice", "agent:alice"),
            "agent:alice"
        ));
        assert!(!author_matches(
            &author_attitude("self", "self"),
            "agent:alice"
        ));
        assert!(!author_matches(
            &author_attitude("alice", "agent:alicia"),
            "agent:alice"
        ));
    }

    #[test]
    fn s276_5_p3_2_judge_profile_voice_counts_only_when_exact() {
        // F-AGT-4: only the enabled local judge voice contributes an assessment.
        let mut f = frame();
        f.judge_profiles = vec!["craft".into()];
        let assessment = |voice: &str| {
            let mut a = attitude("j", "p", "agent", voice, "a");
            a.basis = "assessment".into();
            a
        };
        let l = lens();
        assert!(
            lens_weight(&l, &f, &assessment("agent:local/ranking/judge-craft/craft")).is_some()
        );
        assert!(lens_weight(&l, &f, &assessment("agent:other/x/judge-craft/craft")).is_none());
        assert!(
            lens_weight(
                &l,
                &f,
                &assessment("agent:local/ranking/comparer-craft/craft")
            )
            .is_none()
        );
        assert!(
            lens_weight(
                &l,
                &f,
                &assessment("xagent:local/ranking/judge-craft/craft")
            )
            .is_none()
        );
        f.judge_voices = vec!["agent:named".into()];
        assert!(lens_weight(&l, &f, &assessment("agent:named")).is_some());
        assert!(lens_weight(&l, &f, &assessment("agent:other")).is_none());
    }

    #[test]
    fn s634_1_ac5_f_agt_4_named_lens_does_not_count_other_mod_agents() {
        let frame = frame();
        let mut named = lens();
        named.voices = vec!["self".into(), "agent:local/ranking/for:local/triage".into()];
        let self_vote = attitude("self", "p", "self", "self", "a");
        let triage_vote = attitude(
            "triage",
            "p",
            "self",
            "agent:local/ranking/for:local/triage",
            "b",
        );
        let other_vote = attitude(
            "other",
            "p",
            "self",
            "agent:local/ranking/for:local/other",
            "b",
        );
        assert!(lens_weight(&named, &frame, &self_vote).is_some());
        assert!(lens_weight(&named, &frame, &triage_vote).is_some());
        assert!(lens_weight(&named, &frame, &other_vote).is_none());
        named.voices = vec!["agent:local/ranking/for:local/triage".into()];
        let mut muted = frame;
        muted
            .muted_voices
            .push("agent:local/ranking/for:local/triage".into());
        assert!(lens_weight(&named, &muted, &triage_vote).is_none());
        let mut view = view(2);
        view.frame = muted;
        view.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        view.attitudes.push(triage_vote);
        let prefs = preferences(&view, &named);
        assert!(rows(&view, &prefs, &priors(&view, &named)).is_empty());
    }

    #[test]
    fn s634_1_ac3_f_shw_k1_only_current_person_pins_are_listed() {
        let mut view = view(2);
        view.attitudes
            .push(on_entry("pin", "n00", PIN, "self", b"in", 1));
        view.attitudes
            .push(on_entry("unpin", "n00", PIN, "self", b"out", 2));
        view.attitudes
            .push(on_entry("agent-pin", "n01", PIN, "agent", b"in", 3));
        assert!(pinned_subjects(&view).is_empty());
        view.attitudes
            .push(on_entry("pin-again", "n00", PIN, "self", b"in", 4));
        let mut peer = on_entry("peer-pin", "n00", PIN, "self", b"in", 5);
        peer.author = "peer".into();
        view.attitudes.push(peer);
        assert_eq!(pinned_subjects(&view), vec!["e00"]);
    }

    #[test]
    fn red_pinned_follows_frame_mute_like_the_order() {
        let mut view = view(1);
        view.attitudes
            .push(on_entry("pin", "n00", PIN, "self", b"in", 1));
        view.frame.muted_voices.push("self".into());
        assert!(pinned_subjects(&view).is_empty());
    }

    #[test]
    fn red_pinned_follows_judge_gate_like_the_order() {
        let mut view = view(1);
        let mut pin = on_entry("pin", "n00", PIN, "self", b"in", 1);
        pin.basis = "assessment".into();
        view.attitudes.push(pin);
        assert!(pinned_subjects(&view).is_empty());
        view.frame.judge_voices.push("self".into());
        assert_eq!(pinned_subjects(&view), vec!["e00"]);
    }

    #[test]
    fn adv_s634_person_weight_reaches_mod_agent_by_author() {
        let mut named = lens();
        named.voices = vec!["self".into(), "agent:local/ranking/for:local/triage".into()];
        named.weights.push(weighted("self", 0));
        let agent = attitude(
            "agent",
            "p",
            "self",
            "agent:local/ranking/for:local/triage",
            "a",
        );
        assert_eq!(lens_view(&named, &frame(), &agent), Some(1.0));
    }

    #[test]
    fn s634_r2_person_weight_by_author_still_counts() {
        let mut weighted_lens = lens();
        weighted_lens.weights.push(weighted("alice", 3000));
        let person = attitude("p1", "p", "alice", "self", "a");
        assert_eq!(lens_view(&weighted_lens, &frame(), &person), Some(3.0));
        weighted_lens.weights[0].milli = 0;
        assert_eq!(lens_view(&weighted_lens, &frame(), &person), None);
    }

    #[test]
    fn s634_r2_agent_voices_governor_policy() {
        let page_ranking = json!({"space": "s", "creator": "self", "opener": "page"});
        assert_eq!(governs(&page_ranking, "page", "page"), Ok(()));
        assert_eq!(
            governs(&page_ranking, "mod:triage", "local/triage"),
            Err("creator_page_only".into())
        );
        let mod_ranking = json!({"space": "s", "creator": "self", "opener": "local/triage"});
        assert_eq!(governs(&mod_ranking, "mod:triage", "local/triage"), Ok(()));
        assert_eq!(
            governs(&mod_ranking, "mod:other", "local/other"),
            Err("creator_page_only".into())
        );
    }

    #[test]
    fn s634_r1_optional_grant_keeps_available_agent_voices() {
        assert!(
            matches!(optional_attitudes(Err("not_granted".into())), Ok(rows) if rows.is_empty())
        );
        assert!(
            matches!(optional_attitudes(Err("not_declared".into())), Ok(rows) if rows.is_empty())
        );
        assert!(
            matches!(optional_attitudes(Err("corrupt_store".into())), Err(error) if error == "corrupt_store")
        );
        let preference = attitude(
            "preference",
            "p",
            "self",
            "agent:local/ranking/for:local/triage",
            "a",
        );
        assert!(matches!(optional_attitudes(Ok(vec![preference])), Ok(rows) if rows.len() == 1));
    }

    #[test]
    fn s634_r1_page_retraction_ignores_another_author() {
        let mut another = on_entry("another", "n00", PIN, "self", b"in", 1);
        another.author = "peer".into();
        assert!(!page_statement_exists(&[another], "n00", PIN));
        assert!(page_statement_exists(
            &[on_entry("own", "n00", PIN, "self", b"in", 2)],
            "n00",
            PIN
        ));
    }

    #[test]
    fn s634_1_ac1_f_agt_4_only_mod_agents_that_spoke_are_offered() {
        let mut view = view(2);
        let named = "agent:local/ranking/for:local/triage";
        view.attitudes
            .push(on_entry("named", "n00", TIER, named, b"A", 1));
        view.attitudes.push(on_entry(
            "foreign",
            "n01",
            TIER,
            "agent:local/ranking/for:local/other",
            b"B",
            2,
        ));
        view.attitudes.push(on_entry(
            "role",
            "n00",
            TIER,
            "agent:local/ranking/judge-careful/careful",
            b"A",
            3,
        ));
        view.attitudes.push(on_entry(
            "other-ranking",
            "n99",
            TIER,
            "agent:local/ranking/for:local/unknown",
            b"A",
            4,
        ));
        let subjects = BTreeSet::from(["n00".into(), "n01".into()]);
        assert_eq!(
            mod_agent_voices(&view.attitudes, &subjects),
            vec!["agent:local/ranking/for:local/other", named]
        );
    }

    #[test]
    fn s634_r1_kind_filter_keeps_unrelated_agent_statements_out() {
        let mut unrelated = on_entry(
            "unrelated",
            "n00",
            "local/other#kind",
            "agent:local/ranking/for:local/triage",
            b"in",
            1,
        );
        unrelated.kind = "local/other#kind".into();
        assert!(mod_agent_voices(&[unrelated], &BTreeSet::from(["n00".into()])).is_empty());
    }

    #[test]
    fn f_agt_4_5_basis_lens_and_enabled_judges_decide_the_order() {
        // F-AGT-4, F-AGT-5: only an enabled judge's assessment counts; the basis lens picks.
        let mut v = view(2);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("o", "p", "self", "self", "a"));
        let mut judged = attitude("j", "p", "agent", "agent:judge", "b");
        judged.basis = "assessment".into();
        v.attitudes.push(judged);
        let first = |v: &Snapshot, basis: &str| {
            let l = Lens {
                basis: basis.into(),
                ..lens()
            };
            let prefs = preferences(v, &l);
            (
                prefs.len(),
                rows(v, &prefs, &Priors::default())
                    .first()
                    .map(|r| r.subject.clone()),
            )
        };
        assert_eq!(
            first(&v, "both"),
            (1, Some("e00".into())),
            "a judge not enabled does not count"
        );
        assert_eq!(first(&v, "assessments"), (0, None));
        v.frame.judge_voices = vec!["agent:judge".into()];
        assert_eq!(first(&v, "opinions"), (1, Some("e00".into())));
        assert_eq!(first(&v, "assessments"), (1, Some("e01".into())));
        assert_eq!(first(&v, "both").0, 2);
    }

    #[test]
    fn s280_1_ac1_a_draft_names_the_calling_mod_and_the_page_as_ranking() {
        assert_eq!(draft_source("page", "page"), "ranking");
        assert_eq!(draft_source("mod:triage", "local/triage"), "local/triage");
        assert_eq!(draft_source("agent:a", "agent:a"), "agent:a");
    }

    #[test]
    fn s280_1_ac3_an_entry_body_has_no_stray_newline() {
        // F-RNK-5: an own entry keeps its supplied body and link without a stray separator.
        assert_eq!(entry_body("", ""), "");
        assert_eq!(entry_body("b", ""), "b");
        assert_eq!(entry_body("", "https://l"), "https://l");
        assert_eq!(entry_body("b", "https://l"), "b\nhttps://l");
    }

    #[test]
    fn s280_1_ac4_an_unknown_ranking_is_missing_for_every_caller() {
        let index =
            json!({"rankings": {"r:1": {"space":"s","creator":"self","opener":"local/triage"}}});
        for (who, identity) in [("page", "page"), ("mod:triage", "local/triage")] {
            assert_eq!(
                governs(&index["rankings"]["r:9"], who, identity),
                Err("ranking_missing".into())
            );
        }
        assert_eq!(governs(&index["rankings"]["r:1"], "page", "page"), Ok(()));
        assert_eq!(
            governs(&index["rankings"]["r:1"], "mod:other", "local/other"),
            Err("creator_page_only".into())
        );
    }

    #[test]
    fn s280_1_ac5_entries_sort_by_number() {
        let mut ids = vec!["x:12", "x:3", "x:1"];
        ids.sort_by(|a, b| by_id(a, b));
        assert_eq!(ids, ["x:1", "x:3", "x:12"]);
    }

    #[test]
    fn s280_1_ac6_a_lens_takes_the_singular_basis() {
        let v = view(2);
        let opinion = attitude("o", "p", "self", "self", "a");
        let mut assessment = attitude("s", "p", "self", "self", "a");
        assessment.basis = "assessment".into();
        for (plural, singular) in [("opinions", "opinion"), ("assessments", "assessment")] {
            let many = Lens {
                basis: plural.into(),
                ..lens()
            };
            let one = Lens {
                basis: singular.into(),
                ..lens()
            };
            assert_eq!(validate_lens(&one), Ok(()));
            for a in [&opinion, &assessment] {
                assert_eq!(lens_view(&many, &v.frame, a), lens_view(&one, &v.frame, a));
            }
        }
        let sideways = Lens {
            basis: "sideways".into(),
            ..lens()
        };
        assert_eq!(validate_lens(&sideways), Err("invalid_lens_basis".into()));
    }
}
