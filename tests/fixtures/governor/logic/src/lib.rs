//! A mod that opens and governs a ranking through C3 (F-API-1), owned by design/TECHNICAL.md section 6.
#![expect(unsafe_code, reason = "wit-bindgen generates component ABI exports")]
wit_bindgen::generate!({ path: "../wit", world: "ranking-governor", generate_all });
use exports::mods::ranking_governor::probe::Guest;
use mods::ranking::api;
struct Governor;
/// Each probe answers the call's value, `ok` for a unit result, or `err:<code>`.
fn answer<T: Into<String>>(result: Result<T, String>) -> String {
    match result {
        Ok(value) => value.into(),
        Err(code) => format!("err:{code}"),
    }
}
fn frame(title: String, criterion: String, open: bool) -> api::Frame {
    api::Frame {
        title,
        criterion,
        open,
        top_k: 0,
        comparer_profiles: vec![],
        judge_profiles: vec![],
        judge_voices: vec![],
        muted_voices: vec![],
        archived: false,
    }
}
impl Guest for Governor {
    fn demo(space: String) -> String {
        answer(api::run_demo(&space))
    }
    fn ping() -> bool {
        true
    }
    fn open(space: String, title: String, criterion: String, open: bool) -> String {
        answer(api::open_ranking(&space, &frame(title, criterion, open)))
    }
    fn entry(ranking: String, title: String) -> String {
        answer(api::create_entry(&ranking, &title, "", ""))
    }
    fn remove(ranking: String, subject: String) -> String {
        answer(api::remove(&ranking, &[subject]).map(|()| "ok"))
    }
    fn choose(ranking: String, prior: String) -> String {
        answer(api::choose_prior(&ranking, &prior).map(|()| "ok"))
    }
    fn reframe(ranking: String, title: String, criterion: String, open: bool) -> String {
        answer(api::set_frame(&ranking, &frame(title, criterion, open)).map(|()| "ok"))
    }
    fn archive(ranking: String) -> String {
        answer(api::archive(&ranking).map(|()| "ok"))
    }
    fn add(ranking: String, subject: String) -> String {
        answer(api::add(&ranking, &[subject]).map(|()| "ok"))
    }
    fn prefer(ranking: String, a: String, b: String, choice: String) -> String {
        answer(api::prefer(&ranking, &a, &b, &choice, "opinion", "draft"))
    }
    fn state_prior(
        ranking: String,
        subject: String,
        per_mille: u32,
        label: String,
        source: String,
    ) -> String {
        answer(api::prior(
            &ranking, &subject, per_mille, &label, &source, "draft",
        ))
    }
}
export!(Governor);
