//! Ranking C3 adapter over the attitudes store, owned by design/TECHNICAL.md sections 1–6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking", generate_all });
#[expect(dead_code, reason = "C1's pinned aggregate includes the shared oracle")]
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
        .or_else(|| index["entries"][ranking][subject]["id"].as_str())
        .map(str::to_string)
}
fn active_entries(ranking: &str, space: &str) -> Result<Vec<(String, api::SubjectRecord)>, String> {
    let index = local();
    let mut entries = Vec::new();
    let Some(mapped) = index["entries"][ranking].as_object() else {
        return Ok(entries);
    };
    let includes = api::current(space, &[INCLUDE.into()], None)?;
    for (subject, _) in mapped {
        let Some(entry) = entry_id(&index, ranking, subject) else {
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
struct Snapshot {
    frame: Frame,
    entries: Vec<(String, String, String)>,
    pairs: BTreeMap<String, (String, String)>,
    attitudes: Vec<api::Attitude>,
}

/// A read's sole C1 read covers the frame, membership, and preferences.
fn snapshot(ranking: &str) -> Result<Snapshot, String> {
    let index = local();
    let space = index["rankings"][ranking]["space"]
        .as_str()
        .ok_or("ranking_missing")?;
    let current = api::current(space, &[FRAME.into(), INCLUDE.into(), PREFER.into()], None)?;
    snapshot_from(&index, ranking, &current)
}
fn snapshot_from(
    index: &Value,
    ranking: &str,
    current: &[api::Attitude],
) -> Result<Snapshot, String> {
    let newest = current
        .iter()
        .filter(|a| a.subject == ranking && a.kind == FRAME)
        .max_by_key(|a| a.seq)
        .ok_or("frame_missing")?;
    let parsed: Value = serde_json::from_slice(&newest.value).map_err(|_| "invalid_frame")?;
    let frame = frame_from(&parsed);
    let mut entries = Vec::new();
    if let Some(mapped) = index["entries"][ranking].as_object() {
        for (subject, info) in mapped {
            let Some(entry) = entry_id(index, ranking, subject) else {
                continue;
            };
            let included = current
                .iter()
                .filter(|a| a.kind == INCLUDE && a.subject == entry)
                .max_by_key(|a| a.seq)
                .is_some_and(|a| a.value == b"in");
            if included {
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
        frame,
        entries,
        pairs,
        attitudes: current.to_vec(),
    })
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
fn ensure_pair_from_snapshot(
    ranking: &str,
    a: &str,
    b: &str,
    view: &Snapshot,
) -> Result<String, String> {
    let mut index = local();
    if let Some(id) = pair_id(&index, ranking, a, b) {
        return Ok(id);
    }
    let space = index["rankings"][ranking]["space"]
        .as_str()
        .ok_or("ranking_missing")?
        .to_string();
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
    let id = api::subject(
        &space,
        PAIR,
        &format!("{} or {}?", first.1, second.1),
        &format!(
            "Criterion: {}\nA: {}\n{}\nB: {}\n{}",
            view.frame.criterion, first.1, first.2, second.1, second.2
        ),
        &[ranking.into(), a.into(), b.into()],
    )?;
    index["pairs"][ranking][format!("{a}|{b}")] = json!(id);
    save(&index)?;
    Ok(id)
}
fn lens_weight(lens: &Lens, frame: &Frame, attitude: &api::Attitude) -> Option<f64> {
    if frame.muted_voices.contains(&attitude.voice) {
        return None;
    }
    if attitude.basis == "assessment"
        && !frame.judge_voices.contains(&attitude.voice)
        && !frame
            .judge_profiles
            .iter()
            .any(|profile| attitude.voice == format!("{}/judge-{profile}/{profile}", voice()))
    {
        return None;
    }
    let selection = match lens.voices.as_slice() {
        [one] if one == "people" => attitudes_agg::Selection::People,
        [one] if one == "agents" => attitudes_agg::Selection::Agents,
        _ => attitudes_agg::Selection::Both,
    };
    if !lens.voices.is_empty()
        && !lens.voices.iter().any(|v| {
            matches!(v.as_str(), "people" | "agents" | "both")
                || v == &attitude.voice
                || v == &attitude.author
        })
    {
        return None;
    }
    let basis = match lens.basis.as_str() {
        "opinions" => attitudes_agg::Basis::Opinion,
        "assessments" => attitudes_agg::Basis::Assessment,
        _ => attitudes_agg::Basis::Both,
    };
    let weights = lens
        .weights
        .iter()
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
        subject_type: PAIR.into(),
        kind: attitude.kind.clone(),
        value: attitude.value.clone(),
    };
    shared.weight(&input).map(|w| f64::from(w) / 1000.0)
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
            if attitude.kind != PREFER {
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
fn rows(snapshot: &Snapshot, prefs: &[(api::Attitude, fit::Vote)]) -> Vec<Row> {
    let votes: Vec<_> = prefs.iter().map(|(_, vote)| vote.clone()).collect();
    let strengths = fit::fit(&votes);
    let mut own = BTreeMap::<String, Vec<fit::Vote>>::new();
    for (attitude, vote) in prefs {
        own.entry(format!("{}:{}", attitude.author, attitude.voice))
            .or_default()
            .push(vote.clone());
    }
    let own_fits: Vec<_> = own.values().map(|votes| fit::fit(votes)).collect();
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
        out.push(Row {
            subject: subject.clone(),
            title: title.clone(),
            strength_milli: strength.map_or(0, |s| (s * 1000.0).round() as u32),
            score_milli: strength.map_or(0, |s| (s / (1.0 + s) * 1000.0).round() as u32),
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
    out
}
fn top_rows(snapshot: &Snapshot, prefs: &[(api::Attitude, fit::Vote)], k: u32) -> Vec<Row> {
    let mut out = rows(snapshot, prefs);
    let votes: Vec<_> = prefs.iter().map(|(_, vote)| vote.clone()).collect();
    let strengths = fit::fit(&votes);
    let limit = if k == 0 {
        snapshot.frame.top_k.max(1)
    } else {
        k
    } as usize;
    let limit = limit.min(out.len());
    let unknown_outside = out.iter().skip(limit).any(|row| row.comparisons == 0);
    let high_outside = out
        .iter()
        .skip(limit)
        .filter(|row| row.comparisons > 0)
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
    if !unknown_outside {
        for row in out.iter_mut().take(limit).filter(|row| row.comparisons > 0) {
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
    }
    out.truncate(limit);
    out
}
fn worklist(
    view: &Snapshot,
    prefs: &[(api::Attitude, fit::Vote)],
    taker: &str,
    draft_pairs: &BTreeSet<(String, String)>,
    count: u32,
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
    let strengths = fit::fit(&all_votes);
    let ordered = rows(view, prefs);
    let top = top_rows(view, prefs, 0);
    let likely: BTreeSet<String> = top
        .iter()
        .filter(|row| row.certainty != "sure")
        .map(|row| row.subject.clone())
        .collect();
    let boundary = usize::try_from(view.frame.top_k.max(1)).unwrap_or(usize::MAX);
    let neighbours: BTreeSet<String> = ordered
        .iter()
        .skip(boundary.saturating_sub(1))
        .take(2)
        .map(|row| row.subject.clone())
        .collect();
    let cover_phase = entries
        .iter()
        .any(|(id, _, _)| comparisons.get(id).copied().unwrap_or(0) < 2);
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
fn author_matches(attitude: &api::Attitude, taker: &str) -> bool {
    if taker == "self" {
        (attitude.author == "self" && attitude.voice == "self") || attitude.voice == voice()
    } else {
        attitude.voice == taker
    }
}
fn validate_lens(lens: &Lens) -> Result<(), String> {
    if matches!(lens.basis.as_str(), "both" | "opinions" | "assessments") {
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
        let mut index = local();
        let mut spaces = BTreeSet::new();
        if let Some(rankings) = index["rankings"].as_object() {
            for info in rankings.values() {
                if let Some(space) = info["space"].as_str() {
                    spaces.insert(space.to_string());
                }
            }
        }
        for space in spaces {
            let Ok(current) =
                api::current(&space, &[FRAME.into(), INCLUDE.into(), PREFER.into()], None)
            else {
                continue;
            };
            let ranking_ids: Vec<String> = index["rankings"]
                .as_object()
                .into_iter()
                .flat_map(|m| m.iter())
                .filter(|(_, info)| info["space"] == space)
                .map(|(id, _)| id.clone())
                .collect();
            for id in ranking_ids {
                let mut subjects = BTreeSet::new();
                subjects.insert(id.clone());
                subjects.extend(
                    index["entries"][&id]
                        .as_object()
                        .into_iter()
                        .flat_map(|m| m.values())
                        .filter_map(|v| v.as_str().or_else(|| v["id"].as_str()))
                        .map(str::to_string),
                );
                subjects.extend(
                    index["pairs"][&id]
                        .as_object()
                        .into_iter()
                        .flat_map(|m| m.values())
                        .filter_map(Value::as_str)
                        .map(str::to_string),
                );
                let mark = current
                    .iter()
                    .filter(|a| subjects.contains(&a.subject))
                    .fold(14_695_981_039_346_656_037_u64, |hash, a| {
                        (hash ^ a.seq).wrapping_mul(1_099_511_628_211)
                    });
                if index["seen"][&id].as_u64() != Some(mark) {
                    index["seen"][&id] = json!(mark);
                    changes::order_changed(&id);
                }
            }
        }
        let _ = save(&index);
    }
}
impl Guest for Mod {
    fn list(space: String) -> Result<Vec<RankingRecord>, String> {
        declare(&[])?;
        let index = local();
        if !index["rankings"]
            .as_object()
            .is_some_and(|rankings| rankings.values().any(|info| info["space"] == space))
        {
            return Ok(vec![]);
        }
        let current = api::current(&space, &[FRAME.into(), INCLUDE.into(), PREFER.into()], None)?;
        let mut out = Vec::new();
        if let Some(rankings) = index["rankings"].as_object() {
            for (id, info) in rankings {
                if info["space"] != space {
                    continue;
                }
                let view = snapshot_from(&index, id, &current)?;
                if view.frame.archived {
                    continue;
                }
                out.push(RankingRecord {
                    id: id.clone(),
                    space: space.clone(),
                    creator: info["creator"].as_str().unwrap_or_default().into(),
                    entries: view.entries.len() as u32,
                    frame: view.frame,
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
        Ok(snapshot(&ranking)?
            .entries
            .into_iter()
            .map(|(subject, title, body)| EntryRecord {
                subject,
                title,
                body,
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
                index["entries"][&ranking][&subject] =
                    json!({"id":id,"title":item.title,"body":item.body});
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
        validate_lens(&lens)?;
        let view = snapshot(&ranking)?;
        Ok(rows(&view, &preferences(&view, &lens)))
    }
    fn top(ranking: String, lens: Lens, k: u32) -> Result<Vec<Row>, String> {
        validate_lens(&lens)?;
        let view = snapshot(&ranking)?;
        Ok(top_rows(&view, &preferences(&view, &lens), k))
    }
    fn own(ranking: String, author: String, lens: Lens) -> Result<Vec<OwnRow>, String> {
        validate_lens(&lens)?;
        let view = snapshot(&ranking)?;
        let votes: Vec<_> = preferences(&view, &lens)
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
        validate_lens(&lens)?;
        let view = snapshot(&ranking)?;
        let prefs = preferences(&view, &lens);
        let mut drafts = BTreeSet::new();
        if taker == "self" {
            let index = local();
            let space = index["rankings"][&ranking]["space"]
                .as_str()
                .ok_or("ranking_missing")?;
            for draft in api::drafts(space)? {
                if draft.kind == PREFER
                    && let Some(pair) = view.pairs.get(&draft.subject)
                {
                    drafts.insert(pair.clone());
                }
            }
        }
        let mut out = Vec::new();
        for (priority, a, b, cover_phase) in worklist(&view, &prefs, &taker, &drafts, count) {
            let id = ensure_pair_from_snapshot(&ranking, &a, &b, &view)?;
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
                priority,
            });
        }
        Ok(out)
    }
    fn inspect(ranking: String, target: String, lens: Lens) -> Result<Vec<Inspection>, String> {
        validate_lens(&lens)?;
        let view = snapshot(&ranking)?;
        let space = local()["rankings"][&ranking]["space"]
            .as_str()
            .ok_or("ranking_missing")?
            .to_string();
        let ids: BTreeSet<String> = view
            .pairs
            .iter()
            .filter(|(id, (a, b))| {
                target == ranking
                    || target == **id
                    || target == *a
                    || target == *b
                    || target == "self"
                    || target.starts_with("agent:")
            })
            .map(|(id, _)| id.clone())
            .collect();
        let mut attitudes = view.attitudes;
        attitudes.extend(api::drafts(&space)?);
        Ok(attitudes
            .into_iter()
            .filter(|attitude| {
                ids.contains(&attitude.subject)
                    && (target != "self" && !target.starts_with("agent:")
                        || author_matches(attitude, &target))
                    && lens_weight(&lens, &view.frame, attitude).is_some()
            })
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
    fn pending_drafts(ranking: String) -> Result<Vec<Inspection>, String> {
        let index = local();
        let space = index["rankings"][&ranking]["space"]
            .as_str()
            .ok_or("ranking_missing")?;
        let ids: BTreeSet<_> = index["pairs"][&ranking]
            .as_object()
            .into_iter()
            .flat_map(|pairs| pairs.values())
            .filter_map(Value::as_str)
            .collect();
        Ok(api::drafts(space)?
            .into_iter()
            .filter(|a| a.kind == PREFER && ids.contains(a.subject.as_str()))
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

#[cfg(test)]
mod reducer_tests {
    use super::*;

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
            entries,
            pairs: BTreeMap::new(),
            attitudes: vec![],
        }
    }
    #[test]
    fn f1_2_unknown_entries_block_certainty() {
        let mut v = view(15);
        v.pairs.insert("p".into(), ("e00".into(), "e01".into()));
        v.attitudes.push(attitude("a", "p", "self", "self", "a"));
        let prefs = preferences(&v, &lens());
        assert_eq!(rows(&v, &prefs).len(), 15);
        assert_eq!(top_rows(&v, &prefs, 5).len(), 5);
        assert!(
            top_rows(&v, &prefs, 5)
                .iter()
                .all(|row| row.certainty != "sure")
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
            rows(&v, &preferences(&v, &l))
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
        assert_eq!(rows(&v, &prefs).len(), 15);
        assert_eq!(top_rows(&v, &prefs, 5).len(), 5);
    }
    #[test]
    fn f1_7_remove_restore_and_cover_then_compare() {
        let mut v = view(4);
        let empty = preferences(&v, &lens());
        let first = worklist(&v, &empty, "self", &BTreeSet::new(), 1);
        assert_eq!(first[0].0, 10_000);
        assert!(first[0].3);
        v.entries.pop();
        assert_eq!(rows(&v, &empty).len(), 3);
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
        let next = worklist(&v, &prefs, "self", &BTreeSet::new(), 2);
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
        let ranking = rows(&v, &prefs);
        assert_eq!(ranking[0].subject, "e00");
        assert_eq!(ranking[0].comparisons, 2);
        assert!(
            fit::own_score(fit::fit(&[prefs[0].1.clone()])["e00"])
                > fit::own_score(fit::fit(&[prefs[1].1.clone()])["e00"])
        );
    }
}
