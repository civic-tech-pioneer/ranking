//! Ranking C3 adapter over the attitudes store, owned by design/TECHNICAL.md sections 1–6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking", generate_all });
#[expect(
    dead_code,
    reason = "C1 requires the pinned aggregate source for future versioned reductions"
)]
mod attitudes_agg;
mod fit;
use exports::mods::ranking::api::{
    EntryRecord, Frame, Guest, Inspection, Lens, OwnRow, Pair, RankingRecord, Row,
};
use mods::attitudes::api;
use mods::ranking::changes;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use watane::host::{caller, manage, state};

const RANKING: &str = "local/ranking#subject.ranking";
const ITEM: &str = "local/ranking#subject.item";
const ENTRY: &str = "local/ranking#subject.entry";
const PAIR: &str = "local/ranking#subject.pair";
const FRAME: &str = "local/ranking#ranking.frame";
const INCLUDE: &str = "local/ranking#ranking.include";
const PREFER: &str = "local/ranking#ranking.prefer";
const WORK: &str = "local/ranking#ranking.worklist";
const KINDS: [&str; 8] = [RANKING, ITEM, ENTRY, PAIR, FRAME, INCLUDE, PREFER, WORK];

fn local() -> Value {
    state::get("ranking-index")
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_else(|| json!({"rankings": {}, "entries": {}, "pairs": {}, "reads": []}))
}
fn save(data: &Value) -> Result<(), String> {
    let encoded = serde_json::to_vec(data).map_err(|_| "encode_error")?;
    state::put("ranking-index", &encoded);
    Ok(())
}
fn declare(extra: &[String]) -> Result<(), String> {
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
    if data["declared"] != true || data["reads"] != json!(reads) {
        api::declare(&reads, &writes)?;
        data["reads"] = json!(reads);
        data["declared"] = json!(true);
        save(&data)?;
    }
    Ok(())
}
fn kind_of(id: &str) -> Result<String, String> {
    id.rsplit_once(':')
        .map(|(kind, _)| kind.to_string())
        .ok_or("invalid_subject".into())
}
fn voice() -> String {
    "agent:local/ranking".into()
}
fn provenance() -> api::SourceProvenance {
    api::SourceProvenance {
        source: "ranking".into(),
    }
}
fn record(id: &str) -> Result<api::SubjectRecord, String> {
    declare(&[kind_of(id)?])?;
    api::get(id).and_then(|item| item.ok_or("subject_missing".into()))
}
fn frame_json(frame: &Frame) -> Value {
    json!({"title":frame.title,"criterion":frame.criterion,"open":frame.open,"top_k":frame.top_k,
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
fn frame_for(ranking: &str) -> Result<(api::SubjectRecord, Frame), String> {
    let subject = record(ranking)?;
    if subject.kind != RANKING {
        return Err("not_ranking".into());
    }
    let data = api::current(&subject.space, &[FRAME.into()], Some(&[ranking.into()]))?;
    let newest = data
        .iter()
        .max_by_key(|attitude| attitude.seq)
        .ok_or("frame_missing")?;
    let parsed: Value = serde_json::from_slice(&newest.value).map_err(|_| "invalid_frame")?;
    Ok((subject, frame_from(&parsed)))
}
fn write_frame(subject: &api::SubjectRecord, frame: &Frame) -> Result<(), String> {
    for profile in &frame.comparer_profiles {
        api::declare_role(
            &format!("comparer-{profile}"),
            profile,
            WORK,
            PAIR,
            PREFER,
            "opinion",
            "stated",
        )?;
    }
    for profile in &frame.judge_profiles {
        api::declare_role(
            &format!("judge-{profile}"),
            profile,
            WORK,
            PAIR,
            PREFER,
            "assessment",
            "stated",
        )?;
    }
    let value = serde_json::to_vec(&frame_json(frame)).map_err(|_| "encode_error")?;
    api::state(
        &subject.space,
        &subject.id,
        FRAME,
        &value,
        "opinion",
        &provenance(),
        &voice(),
    )?;
    changes::order_changed(&subject.id);
    Ok(())
}
fn entry_id(index: &Value, ranking: &str, subject: &str) -> Option<String> {
    index["entries"][ranking][subject]
        .as_str()
        .map(str::to_string)
}
fn active_entries(ranking: &str, space: &str) -> Result<Vec<(String, api::SubjectRecord)>, String> {
    let index = local();
    let mut entries = Vec::new();
    let Some(mapped) = index["entries"][ranking].as_object() else {
        return Ok(entries);
    };
    let includes = api::current(space, &[INCLUDE.into()], None)?;
    for (subject, entry) in mapped {
        let Some(entry) = entry.as_str() else {
            continue;
        };
        let active = includes
            .iter()
            .filter(|a| a.subject == entry)
            .max_by_key(|a| a.seq)
            .is_some_and(|a| a.value == b"in");
        if active {
            entries.push((subject.clone(), record(subject)?));
        }
    }
    entries.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(entries)
}
fn pair_id(index: &Value, ranking: &str, a: &str, b: &str) -> Option<String> {
    let key = format!("{a}|{b}");
    index["pairs"][ranking][key].as_str().map(str::to_string)
}
fn ensure_pair(ranking: &str, a: &str, b: &str) -> Result<String, String> {
    let (parent, frame) = frame_for(ranking)?;
    let (a, b) = if a < b { (a, b) } else { (b, a) };
    if a == b {
        return Err("same_entry".into());
    }
    let mut index = local();
    if let Some(id) = pair_id(&index, ranking, a, b) {
        return Ok(id);
    }
    let first = record(a)?;
    let second = record(b)?;
    if first.space != parent.space || second.space != parent.space {
        return Err("wrong_space".into());
    }
    let title = format!("{} or {}?", first.title, second.title);
    let body = format!(
        "Criterion: {}\nA: {}\n{}\nB: {}\n{}",
        frame.criterion, first.title, first.body, second.title, second.body
    );
    let id = api::subject(
        &parent.space,
        PAIR,
        &title,
        &body,
        &[ranking.into(), a.into(), b.into()],
    )?;
    index["pairs"][ranking][format!("{a}|{b}")] = json!(id);
    save(&index)?;
    Ok(id)
}
fn applies(lens: &Lens, frame: &Frame, attitude: &api::Attitude) -> bool {
    if frame.muted_voices.contains(&attitude.voice) {
        return false;
    }
    if !lens.voices.is_empty() {
        let agent = attitude.voice.starts_with("agent:");
        let selected = lens.voices.iter().any(|voice| {
            voice == &attitude.voice
                || voice == &attitude.author
                || voice == "both"
                || (voice == "people" && !agent)
                || (voice == "agents" && agent)
        });
        if !selected {
            return false;
        }
    }
    if lens.basis == "opinions" && attitude.basis != "opinion" {
        return false;
    }
    if lens.basis == "assessments" && attitude.basis != "assessment" {
        return false;
    }
    if attitude.basis == "assessment"
        && !frame.judge_voices.contains(&attitude.voice)
        && !frame.judge_profiles.iter().any(|profile| {
            attitude
                .voice
                .ends_with(&format!("/judge-{profile}/{profile}"))
        })
    {
        return false;
    }
    true
}
fn weight(lens: &Lens, attitude: &api::Attitude) -> f64 {
    lens.weights
        .iter()
        .find(|weight| weight.voice == attitude.voice || weight.voice == attitude.author)
        .map_or(1.0, |weight| weight.milli as f64 / 1000.0)
}
fn preferences(
    ranking: &str,
    space: &str,
    frame: &Frame,
    lens: &Lens,
) -> Result<Vec<(api::Attitude, fit::Vote)>, String> {
    let active: BTreeSet<String> = active_entries(ranking, space)?
        .into_iter()
        .map(|(id, _)| id)
        .collect();
    let index = local();
    let mut out = Vec::new();
    let Some(pairs) = index["pairs"][ranking].as_object() else {
        return Ok(out);
    };
    let ids: Vec<String> = pairs
        .values()
        .filter_map(Value::as_str)
        .map(str::to_string)
        .collect();
    let attitudes = api::current(space, &[PREFER.into()], Some(&ids))?;
    for attitude in attitudes {
        if !applies(lens, frame, &attitude) {
            continue;
        }
        let pair = record(&attitude.subject)?;
        if pair.refs.len() != 3
            || !active.contains(&pair.refs[1])
            || !active.contains(&pair.refs[2])
        {
            continue;
        }
        let Ok(choice) = String::from_utf8(attitude.value.clone()) else {
            continue;
        };
        if !matches!(choice.as_str(), "a" | "b" | "equal") {
            continue;
        }
        let vote = fit::Vote {
            a: pair.refs[1].clone(),
            b: pair.refs[2].clone(),
            choice,
            weight: weight(lens, &attitude),
        };
        out.push((attitude, vote));
    }
    Ok(out)
}
fn rows(ranking: &str, lens: &Lens) -> Result<Vec<Row>, String> {
    let (parent, frame) = frame_for(ranking)?;
    let entries = active_entries(ranking, &parent.space)?;
    let preferences = preferences(ranking, &parent.space, &frame, lens)?;
    let votes: Vec<_> = preferences.iter().map(|(_, vote)| vote.clone()).collect();
    let strengths = fit::fit(&votes);
    let mut out = Vec::new();
    for (subject, item) in entries {
        let Some(strength) = strengths.get(&subject).copied() else {
            continue;
        };
        let comparisons = votes
            .iter()
            .filter(|vote| vote.a == subject || vote.b == subject)
            .count() as u32;
        let mut own = BTreeMap::<String, Vec<fit::Vote>>::new();
        for (attitude, vote) in &preferences {
            own.entry(format!("{}:{}", attitude.author, attitude.voice))
                .or_default()
                .push(vote.clone());
        }
        let own_scores: Vec<f64> = own
            .values()
            .filter_map(|votes| {
                fit::fit(votes)
                    .get(&subject)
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
        out.push(Row {
            subject,
            title: item.title,
            strength_milli: (strength * 1000.0).round() as u32,
            score_milli: (strength / (1.0 + strength) * 1000.0).round() as u32,
            comparisons,
            split,
            certainty: "likely".into(),
        });
    }
    out.sort_by(|a, b| {
        b.score_milli
            .cmp(&a.score_milli)
            .then(b.comparisons.cmp(&a.comparisons))
            .then(a.subject.cmp(&b.subject))
    });
    Ok(out)
}
fn top_rows(ranking: &str, lens: &Lens, k: u32) -> Result<Vec<Row>, String> {
    let mut out = rows(ranking, lens)?;
    let (parent, frame) = frame_for(ranking)?;
    let votes: Vec<_> = preferences(ranking, &parent.space, &frame, lens)?
        .into_iter()
        .map(|(_, vote)| vote)
        .collect();
    let strengths = fit::fit(&votes);
    let limit = if k == 0 {
        frame.top_k.max(1) as usize
    } else {
        k as usize
    }
    .min(out.len());
    let high_outside = out
        .iter()
        .skip(limit)
        .map(|row| {
            fit::interval(
                row.strength_milli as f64 / 1000.0,
                &strengths,
                &votes,
                &row.subject,
            )
            .1
        })
        .fold(0.0, f64::max);
    for row in out.iter_mut().take(limit) {
        if fit::interval(
            row.strength_milli as f64 / 1000.0,
            &strengths,
            &votes,
            &row.subject,
        )
        .0 > high_outside
        {
            row.certainty = "sure".into();
        }
    }
    out.truncate(limit);
    Ok(out)
}
fn author_matches(attitude: &api::Attitude, taker: &str) -> bool {
    if taker == "self" {
        attitude.author == "self" && attitude.voice == "self"
    } else {
        attitude.voice == taker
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
fn require_page() -> Result<(), String> {
    if caller::who() == "page" {
        Ok(())
    } else {
        Err("creator_page_only".into())
    }
}

struct Mod;
impl exports::mods::attitudes::changes::Guest for Mod {
    fn changed() {
        let index = local();
        if let Some(rankings) = index["rankings"].as_object() {
            for id in rankings.keys() {
                changes::order_changed(id);
            }
        }
    }
}
impl Guest for Mod {
    fn list(space: String) -> Result<Vec<RankingRecord>, String> {
        declare(&[])?;
        let index = local();
        let mut out = Vec::new();
        if let Some(rankings) = index["rankings"].as_object() {
            for (id, info) in rankings {
                if info["space"] != space {
                    continue;
                }
                let (_, frame) = frame_for(id)?;
                if frame.archived {
                    continue;
                }
                out.push(RankingRecord {
                    id: id.clone(),
                    space: space.clone(),
                    creator: info["creator"].as_str().unwrap_or_default().into(),
                    entries: active_entries(id, &space)?.len() as u32,
                    frame,
                });
            }
        }
        Ok(out)
    }
    fn open_ranking(space: String, frame: Frame) -> Result<String, String> {
        require_page()?;
        declare(&[])?;
        if frame.title.trim().is_empty() || frame.criterion.trim().is_empty() {
            return Err("invalid_frame".into());
        }
        let id = api::subject(&space, RANKING, &frame.title, &frame.criterion, &[])?;
        let subject = record(&id)?;
        write_frame(&subject, &frame)?;
        let mut index = local();
        index["rankings"][&id] = json!({"space":space,"creator":caller::identity()});
        save(&index)?;
        Ok(id)
    }
    fn set_frame(ranking: String, frame: Frame) -> Result<(), String> {
        require_page()?;
        let (subject, _) = frame_for(&ranking)?;
        write_frame(&subject, &frame)
    }
    fn archive(ranking: String) -> Result<(), String> {
        require_page()?;
        let (subject, mut frame) = frame_for(&ranking)?;
        frame.archived = true;
        write_frame(&subject, &frame)
    }
    fn entries(ranking: String) -> Result<Vec<EntryRecord>, String> {
        let (parent, _) = frame_for(&ranking)?;
        let active = active_entries(&ranking, &parent.space)?;
        Ok(active
            .into_iter()
            .map(|(subject, item)| EntryRecord {
                subject,
                title: item.title,
                body: item.body,
                included: true,
            })
            .collect())
    }
    fn add(ranking: String, subjects: Vec<String>) -> Result<(), String> {
        let (parent, frame) = frame_for(&ranking)?;
        if !frame.open {
            require_page()?;
        }
        for subject in subjects {
            let item = record(&subject)?;
            if item.space != parent.space {
                return Err("wrong_space".into());
            }
            let mut index = local();
            let entry = if let Some(id) = entry_id(&index, &ranking, &subject) {
                id
            } else {
                let id = api::subject(
                    &parent.space,
                    ENTRY,
                    &item.title,
                    "",
                    &[ranking.clone(), subject.clone()],
                )?;
                index["entries"][&ranking][&subject] = json!(id);
                save(&index)?;
                id
            };
            api::state(
                &parent.space,
                &entry,
                INCLUDE,
                b"in",
                "opinion",
                &provenance(),
                &voice(),
            )?;
        }
        changes::order_changed(&ranking);
        Ok(())
    }
    fn create_entry(
        ranking: String,
        title: String,
        body: String,
        link: String,
    ) -> Result<String, String> {
        let (parent, frame) = frame_for(&ranking)?;
        if !frame.open {
            require_page()?;
        }
        if title.trim().is_empty() {
            return Err("empty_title".into());
        }
        let item = api::subject(
            &parent.space,
            ITEM,
            &title,
            &format!("{body}\n{link}"),
            std::slice::from_ref(&ranking),
        )?;
        Self::add(ranking, vec![item.clone()])?;
        Ok(item)
    }
    fn remove(ranking: String, subjects: Vec<String>) -> Result<(), String> {
        let (parent, frame) = frame_for(&ranking)?;
        if !frame.open {
            require_page()?;
        }
        let index = local();
        for subject in subjects {
            let entry = entry_id(&index, &ranking, &subject).ok_or("entry_missing")?;
            api::state(
                &parent.space,
                &entry,
                INCLUDE,
                b"out",
                "opinion",
                &provenance(),
                &voice(),
            )?;
        }
        changes::order_changed(&ranking);
        Ok(())
    }
    fn prefer(
        ranking: String,
        a: String,
        b: String,
        choice: String,
        basis: String,
        mode: String,
    ) -> Result<String, String> {
        let (parent, frame) = frame_for(&ranking)?;
        let active: BTreeSet<_> = active_entries(&ranking, &parent.space)?
            .into_iter()
            .map(|(id, _)| id)
            .collect();
        if !active.contains(&a) || !active.contains(&b) {
            return Err("entry_missing".into());
        }
        if !matches!(choice.as_str(), "a" | "b" | "equal")
            || !matches!(basis.as_str(), "opinion" | "assessment")
        {
            return Err("invalid_preference".into());
        }
        if basis == "assessment" && !frame.judge_voices.contains(&voice()) {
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
        if caller::who() != "page" && mode == "state" {
            return Err("external_voice_unavailable".into());
        }
        let pair = ensure_pair(&ranking, first, second)?;
        let result = api::draft(
            &parent.space,
            &pair,
            PREFER,
            canonical.as_bytes(),
            &basis,
            &provenance(),
            &voice(),
        )?;
        changes::order_changed(&ranking);
        Ok(result)
    }
    fn tier(
        _ranking: String,
        _subject: String,
        _tier: String,
        _mode: String,
    ) -> Result<String, String> {
        Err("unsupported".into())
    }
    fn prior(
        _ranking: String,
        _subject: String,
        _per_mille: u32,
        _label: String,
        _source: String,
        _mode: String,
    ) -> Result<String, String> {
        Err("unsupported".into())
    }
    fn order(ranking: String, lens: Lens) -> Result<Vec<Row>, String> {
        rows(&ranking, &lens)
    }
    fn top(ranking: String, lens: Lens, k: u32) -> Result<Vec<Row>, String> {
        top_rows(&ranking, &lens, k)
    }
    fn own(ranking: String, author: String, lens: Lens) -> Result<Vec<OwnRow>, String> {
        let (parent, frame) = frame_for(&ranking)?;
        let votes: Vec<_> = preferences(&ranking, &parent.space, &frame, &lens)?
            .into_iter()
            .filter(|(attitude, _)| author_matches(attitude, &author))
            .map(|(_, vote)| vote)
            .collect();
        let fitted = fit::fit(&votes);
        let mut order: Vec<_> = fitted.into_iter().collect();
        order.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
        Ok(order
            .into_iter()
            .enumerate()
            .map(|(place, (subject, strength))| OwnRow {
                subject,
                place: place as u32 + 1,
                own_score_milli: fit::own_score(strength),
            })
            .collect())
    }
    fn next_pairs(
        ranking: String,
        lens: Lens,
        taker: String,
        count: u32,
    ) -> Result<Vec<Pair>, String> {
        let (parent, frame) = frame_for(&ranking)?;
        let entries = active_entries(&ranking, &parent.space)?;
        let prefs = preferences(&ranking, &parent.space, &frame, &lens)?;
        let mut comparisons = BTreeMap::<String, u32>::new();
        let mut judged = BTreeSet::<(String, String)>::new();
        let mut all_votes = Vec::new();
        for (attitude, vote) in &prefs {
            all_votes.push(vote.clone());
            if author_matches(attitude, &taker) {
                *comparisons.entry(vote.a.clone()).or_default() += 1;
                *comparisons.entry(vote.b.clone()).or_default() += 1;
                judged.insert((vote.a.clone(), vote.b.clone()));
            }
        }
        if taker == "self" {
            for draft in api::drafts(&parent.space)? {
                if draft.kind != PREFER || draft.voice != voice() {
                    continue;
                }
                let pair = record(&draft.subject)?;
                if pair.refs.len() != 3 || pair.refs[0] != ranking {
                    continue;
                }
                let a = pair.refs[1].clone();
                let b = pair.refs[2].clone();
                if judged.insert((a.clone(), b.clone())) {
                    *comparisons.entry(a).or_default() += 1;
                    *comparisons.entry(b).or_default() += 1;
                }
            }
        }
        let strengths = fit::fit(&all_votes);
        let ordered = rows(&ranking, &lens)?;
        let top = top_rows(&ranking, &lens, 0)?;
        let likely: BTreeSet<String> = top
            .iter()
            .filter(|row| row.certainty != "sure")
            .map(|row| row.subject.clone())
            .collect();
        let boundary = usize::try_from(frame.top_k.max(1)).unwrap_or(usize::MAX);
        let neighbours: BTreeSet<String> = ordered
            .iter()
            .skip(boundary.saturating_sub(1))
            .take(2)
            .map(|row| row.subject.clone())
            .collect();
        let cover_phase = entries
            .iter()
            .any(|(id, _)| comparisons.get(id).copied().unwrap_or(0) < 2);
        let mut candidates = Vec::new();
        for i in 0..entries.len() {
            for j in i + 1..entries.len() {
                let a = &entries[i].0;
                let b = &entries[j].0;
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
                    && !likely.contains(a)
                    && !likely.contains(b)
                    && !neighbours.contains(a)
                    && !neighbours.contains(b)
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
                    let sa = strengths.get(a).copied().unwrap_or(1.0);
                    let sb = strengths.get(b).copied().unwrap_or(1.0);
                    let p = sa / (sa + sb);
                    (1000.0 * 4.0 * p * (1.0 - p) / (1.0 + pair_games)).round() as u32
                };
                let tie = tie_hash(&taker, &format!("{a}|{b}"));
                candidates.push((std::cmp::Reverse(priority), tie, a.clone(), b.clone()));
            }
        }
        candidates.sort();
        let mut out = Vec::new();
        for (reverse_priority, _, a, b) in candidates.into_iter().take(count.min(100) as usize) {
            let id = ensure_pair(&ranking, &a, &b)?;
            out.push(Pair {
                id,
                a,
                b,
                need: if cover_phase { "cover" } else { "compare" }.into(),
                reason: if cover_phase {
                    "two comparisons per entry"
                } else {
                    "top boundary"
                }
                .into(),
                priority: reverse_priority.0,
            });
        }
        Ok(out)
    }
    fn inspect(ranking: String, target: String, lens: Lens) -> Result<Vec<Inspection>, String> {
        let (parent, frame) = frame_for(&ranking)?;
        let index = local();
        let ids: Vec<String> = index["pairs"][&ranking]
            .as_object()
            .into_iter()
            .flat_map(|pairs| pairs.iter())
            .filter(|(key, value)| {
                if target == ranking || value.as_str() == Some(target.as_str()) {
                    return true;
                }
                if let Some((a, b)) = key.split_once('|') {
                    a == target || b == target
                } else {
                    false
                }
            })
            .filter_map(|(_, value)| value.as_str().map(str::to_string))
            .collect();
        let mut attitudes = api::current(&parent.space, &[PREFER.into()], Some(&ids))?;
        attitudes.extend(api::drafts(&parent.space)?);
        Ok(attitudes
            .into_iter()
            .filter(|attitude| ids.contains(&attitude.subject) && applies(&lens, &frame, attitude))
            .map(|attitude| Inspection {
                id: attitude.id,
                author: attitude.author,
                voice: attitude.voice,
                subject: attitude.subject,
                value: attitude.value,
                basis: attitude.basis,
                state: attitude.state,
                source: attitude.prov.source,
                seq: attitude.seq,
            })
            .collect())
    }
    fn open_attitudes() -> Result<(), String> {
        manage::open_page("attitudes").map_err(|error| error.code)
    }
    fn run_role(
        ranking: String,
        role: String,
        profile: String,
        lens: Lens,
    ) -> Result<String, String> {
        let (parent, frame) = frame_for(&ranking)?;
        let valid = (role == format!("comparer-{profile}")
            && frame.comparer_profiles.contains(&profile))
            || (role == format!("judge-{profile}") && frame.judge_profiles.contains(&profile));
        if !valid {
            return Err("role_not_in_frame".into());
        }
        let taker = format!("agent:local/ranking/{role}/{profile}");
        let next = Self::next_pairs(ranking, lens, taker, 1)?;
        let pair = next.first().ok_or("no_pair")?;
        api::run_role(&parent.space, &role, &pair.id, 60_000)
    }
    fn complete_role(ranking: String, role: String, pair: String) -> Result<String, String> {
        let (parent, _) = frame_for(&ranking)?;
        api::complete_role(&parent.space, &role, &pair)
    }
}
export!(Mod);
