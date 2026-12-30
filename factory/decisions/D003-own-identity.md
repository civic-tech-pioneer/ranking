---
id: D003
date: 2026-12-30
rung: 2
trigger: door-C
door: [C]
docs: [design/TECHNICAL.md#9, attitudes design/store/TECHNICAL.md#7, rating design/TECHNICAL.md, deliberation design/map/TECHNICAL.md, triage design/TECHNICAL.md]
blind_agree: true
rounds: 1
codex: local
outcome: concluded
human: pending
---
# D003: how does an installed mod get its own name, and how do others name it?

A record of why, not a rule. It covers rating, ranking, deliberation and triage. Conclusion: a mod builds every kind, voice and source it owns from the host's `caller.self-identity`, and refuses when that fails. A page asks its own logic. A mod that needs a provider's voice asks that provider. Shipped recordings are templates, bound to the real name on load.

## Class
Door C (small added reads in public interfaces). Not Door H: attitudes' ownership check stays as it is, no VISION change, no stored data changes. Kind: judgement. Security test: three times no; the new reads give no authority, and attitudes keeps deriving owner and voice from the host's caller.

## Prompt to Codex (blind)
You are one side of a two-party deliberation about a software design question. Read-only: change no file. You are in a folder with the repositories triage, rating, ranking, deliberation and attitudes (mods on the watane host); watane itself is at watane. Read design/ or spec/ documents and code as you need; read no factory/ or initiatives/ folder. The checkouts may be a few commits behind; use `git show origin/main:<path>`.

QUESTION: A mod installed from a publisher runs as `<publisher key>/<slug>`, a mod from a folder or preview as `local/<slug>`. Rating, ranking, deliberation and triage write `local/<slug>` as a constant into their kinds, voices, sources, pages and recorded demos, so attitudes refuses every write of a published install (`kind_not_owned`). How should each mod, its page, its recorded demo, and another mod that must name it (triage names ranking's comparer voice) get the right name, and how is that proven before a release?

NEEDS: a home where they run as local/<slug> keeps reading its data. No access check gets weaker. The watane:host 0.2.0 interface has `caller.self-identity: func() -> result<string, code>` (the identity of the mod executing the call), and each of the four mods already has it in its copy of the host interface.

VERBATIM:
attitudes logic/src/access.rs:58-89
pub fn checked_declaration(
    identity: &str,
    reads: Vec<String>,
    writes: Vec<String>,
) -> Result<Value, String> {
    if reads.len() + writes.len() > 128 || reads.iter().chain(&writes).any(|kind| kind.len() > 256)
    {
        return Err("declaration_too_large".into());
    }
    if identity
        .split_once('/')
        .is_none_or(|(publisher, slug)| publisher.is_empty() || slug.is_empty())
    {
        return Err("caller_not_mod".into());
    }
    if reads.iter().chain(&writes).any(|kind| !valid_kind(kind)) {
        return Err("invalid_kind".into());
    }
    if writes.iter().any(|kind| {
        kind.split_once('#')
            .is_none_or(|(owner, _)| owner != identity)
    }) {
        return Err("kind_not_owned".into());
    }
    let mut reads = reads;
    let mut writes = writes;
    reads.sort();
    reads.dedup();
    writes.sort();
    writes.dedup();
    Ok(json!({"reads": reads, "writes": writes}))
}

attitudes design/store/TECHNICAL.md:38-38
| `kind` | canonical `<full caller identity>#<capability>.<name>`; the latter part is its presentation. The full identity owns a kind it declares for writing, so two publishers with the same slug keep distinct kinds |

ranking design/TECHNICAL.md:624-628
- The host exposes no read of a capability's own installed identity. The
  `local/ranking` kind and voice constants work in watane-dev but an install
  under another publisher cannot declare or write them. This affects every
  capability until the host or C1 supplies own identity; ranking does not
  substitute a caller-controlled string.

rating design/TECHNICAL.md:438-441
The local deployment uses `local/rating` as its C1 kind owner and role
identity. A published identity needs canonical kinds derived at deployment;
the hard-coded identity is a known deployment limit.


rating design/TECHNICAL.md:857-857
- The external agent voice prefix `agent:local/rating/for:` is tied to this deployment identity; under another identity, judge matching fails closed and mute matching may fail open until the prefix is made canonical.

deliberation design/map/TECHNICAL.md:436-437
The capability identity is pinned to `local/deliberation`; a published
identity needs a checked source for its namespace before it can own C1 kinds.

triage logic/src/lib.rs:3148-3170
    async fn run_comparer(
        board: String,
        lens: api::Lens,
        skip: Vec<String>,
    ) -> Result<String, String> {
        let board = self::board(&board)?;
        let profile = board.comparer_profile.ok_or("comparer_disabled")?;
        let rank_lens = ranking_lens(&lens);
        let taker = format!("agent:local/ranking/comparer-{profile}/{profile}");
        let item_count = board.items.iter().filter(|item| !item.gone).count();
        let all_pairs = item_count.saturating_mul(item_count.saturating_sub(1)) / 2;
        let limit = u32::try_from(all_pairs).unwrap_or(u32::MAX).max(20);
        let mut count = 20u32;
        let pair = loop {
            let pairs = ranking::next_pairs(
                board.ranking.to_owned(),
                rank_lens.to_owned(),
                taker.to_owned(),
                count,
            )
            .await?;
            let exhausted = pairs.len() < count as usize;
            let statuses = statuses_in(&mut HostBoardStore, &board.id)?;

ANSWER in about 800 words:
1. Is the question framed fairly? What is missing?
2. The options you see (at least two): what each changes, how it is undone, arguments for and against, each tied to a clause or to code you name.
3. Your choice, and what evidence would change it.
4. The traps: places where a name is stored, compared, cached, shown or replayed, that a simple replacement of the constants would miss. Name file and line.
5. How can a test or preview run these mods under a publisher identity with today's watane 0.2.0 tools, on Linux CI, without the desktop app and without a real publisher key? Name the command or test support, or say that none exists.
6. Does any option weaken an access check, change a VISION clause or change what stored data means?

## Blind position: Claude (written before reading Codex's)
Choice: O1. Each mod builds its kinds, voices and sources from `caller.self-identity`, read once per call; no fallback to a constant. Where a page or another mod needs a provider's name, the provider answers it: one additive read, the same in rating, ranking and deliberation, that returns the mod's own identity. Triage builds the comparer's voice from ranking's answer.
Options:
- O1 (above). For: attitudes store TECHNICAL ("the full identity owns a kind it declares") stays as is; running as local/<slug> gives the same names, so old data reads on. Against: a small new call in three interfaces; self-identity can fail and must then refuse, not guess.
- O2 like O1, but ranking takes a short taker ("comparer/careful") and resolves the voice itself; pages read voices from records. For: no name crosses the interface. Against: changes the meaning of an argument; pages still build voices for profiles that have not spoken yet.
- O3 write the publisher's name in at publish time. For: no runtime change. Against: the package a person verifies differs from source; each fork must do it; a wrong name fails late.
- O4 let attitudes map local/<slug> kinds to the installed mod. Against: weakens the ownership check (Door H).
Recorded demos name local/<mod>: the mod must replace the name when it loads the recording, or attitudes refuses the replay.
Proof: unit tests with a publisher name in each mod; one served proof with released packages, since a provider resolved from a release runs as <key>/<slug>.
What would change my mind: a host call that gives a consumer its provider's identity.

## Blind position: Codex
1. The framing is fair, but the diagnosis needs updating. I inspected `origin/main`; references below use its line numbers. The host blocker is gone. Also, triage already uses `self_identity()` for bridge provenance and its displayed voice ([lib.rs:953](triage/logic/src/lib.rs:953), line 2950). What is missing is one consistent naming contract, provider discovery, cassette binding, and a release gate. Preserving an existing **local install** is distinct from transferring its data to a published identity; the latter needs a separate migration decision.

2. I see two viable options.

   **Runtime naming:** each mod constructs a namespace from the host’s `caller.self-identity`, retaining existing capability suffixes. All owned kinds, base voices and role voices derive from it. Expose read-only namespace metadata through the mod’s interface for its page and consumers. This follows attitudes’ full-owner rule and its V7 “interface first” clause. One artifact works locally and under any publisher. The cost is replacing constant-dependent functions and updating WIT consumers. With no stored-data rewrite, reverting code leaves records intact, although the old version would again fail under published identities.

   **Deployment-generated naming:** the release pipeline generates matching Rust, page and cassette constants for the intended publisher; ordinary builds retain `local/<slug>`. Every executing artifact checks its generated identity against `self-identity` and refuses a mismatch. This keeps more existing code and produces inspectable artifacts, but requires different artifacts per publisher and makes provider rebinding awkward. Undo means reinstalling the previous correctly bound artifact. Without the runtime equality check, this option merely relocates today’s bug. Neither option needs an attitudes ownership exception.

3. I choose runtime naming. Resolve the host value through a fallible helper; failure must stop the operation, never select `local/`. Keep immediate-caller checks using `caller.identity()`—self and caller answer different questions.

   Each page obtains metadata from its own logic, rather than deriving identity from a hostname, slug, URL parameter or build setting. For triage, add a ranking operation that returns the canonical comparer voice for a ranking/profile. Calling the **linked ranking provider** handles different publishers and bindings without triage duplicating ranking’s voice grammar. Missing support should produce an explicit compatibility error. Version and refresh the affected WIT contracts.

   Recorded answers remain immutable payloads. Treat shipped cassette envelopes as templates; export a bound cassette containing the actual identity, item kind, space, role and profile through the installed mod/page. Keep attitudes’ existing upload validation.

   Evidence that would change my choice: a demonstrated runtime constraint preventing reliable self-identity reads, or a required invariant that every package is permanently bound to one publisher. Neither appears in the inspected contracts.

4. A constants-only patch misses these traps:

   - **Authorization and counting:** rating’s own-caller exception at [lib.rs:592](rating/logic/src/lib.rs:592), judge matching at line 938, external-agent prefix at 944, and retraction at 2314.
   - **Persisted caches:** rating’s declaration payload at [lib.rs:119](rating/logic/src/lib.rs:119); ranking’s saved reads/writes and declaration marker at `logic/src/lib.rs:221`; deliberation’s declaration cache at `logic/src/open.rs:80`. Compare complete resolved payloads and preserve external read kinds.
   - **Page behavior:** rating’s mute/draft matching at `ui-src/src/App.tsx:212,291,299,988`; ranking’s inferred retraction kind at [App.tsx:77](ranking/ui-src/src/App.tsx:77); deliberation’s provenance stripping, labels and draft classification at `ui-src/src/Map.tsx:55,82,434`.
   - **Identity versus object keys:** deliberation maps stable public IDs to physical C1 IDs at [open.rs:391](deliberation/logic/src/open.rs:391). Preserve public IDs and mappings; do not prefix every identifier.
   - **Replay:** ranking recognizes previously replayed voices at `logic/src/lib.rs:2771`. Cassette identity/kind fields occur in rating’s `ui-src/public/cassettes/idea-1-rater-one.json:3,7`, ranking’s `ui-src/public/demo-cassette.json:3,6`, and deliberation’s `ui-src/public/demo/cassette.json:2,7`. Attitudes compares these fields at [App.tsx:419](attitudes/ui-src/src/App.tsx:419).
   - **Cross-mod scheduling:** triage’s comparer taker at `logic/src/lib.rs:3156` must exactly match ranking’s role voice; otherwise answered pairs can remain eligible.

5. Today’s headless support exists through the **Rust host API**, not an identity-switch flag on `watane-dev`. `Harness::open` installs `Source::Folder` ([harness.rs:80](watane/host/src/harness.rs:80)); caller fixtures do not change self-identity.

   On Linux CI, pack built mods, create disposable `watane_log::Log` keys, append signed `Release` entries, and install `Source::Release` through `Host::plan/install` in `Mode::Preview`. No desktop or production publisher key is needed. Existing support is demonstrated by `host/tests/it/verify.rs:41,208`; the latter can run with:

   `cargo test -p watane-host --test it verify::ac4_release_install_survives_restart_with_page_and_calls_host_f_42`

   That tests a fixture, not these four mods. Before release, require a new real-attitudes matrix: existing local-home upgrade/restart; two publisher namespaces; mixed-publisher composition; page mute/judge/retraction behavior; both demo replay paths; comparer progress; and denied foreign-owner writes. Include participant-home binding tests with a test `Confirm`, since preview provider matching intentionally ignores publishers (`host/catalog/TECHNICAL.md:334`).

6. Neither proposed option changes a VISION clause or weakens access. Local names, state keys, object IDs and stored voices must remain byte-identical. Published namespaces represent distinct owners; never silently relabel old records or approvals. Preserve ownership equality, grants, role enablement, draft confirmation and replay restrictions. Update the stale TECHNICAL limitations. This was read-only inspection; I changed no files and ran no tests.

## Tree
```
Q  How do a mod, its page, its recorded demo and another mod that must name it get the right name under a publisher, and how is that proven?
O1 Runtime naming: every owned kind, voice and source is built from caller.self-identity; failure refuses, no fallback. A page asks its own logic. A mod that needs a provider's voice asks the linked provider: ranking answers with the comparer's voice for a role and profile. Shipped recordings are templates, bound to the real name when loaded or exported.
   changes: rating, ranking, deliberation, triage logic, pages, WIT (added reads), their TECHNICAL known limits. door: C. undo: revert; stored data keeps its names.
   + a1 one package works as local and under any publisher; local names stay byte-identical [both, diagnostic: yes]
   + a2 keeps attitudes' rule that the full identity owns a kind [both, diagnostic: yes]
   + a3 the voice grammar stays in ranking [codex, diagnostic: no]
   - c1 small new reads in the interfaces, to keep once used [both, diagnostic: yes]
   - c2 many places to change (caches, counting, page matching, replay); one missed place fails quietly [codex, diagnostic: no]
O2 Names generated at publish time, with a runtime equality check.
   changes: release pipeline of each mod. door: C. undo: reinstall.
   + a4 little code changes [both, diagnostic: yes]
   - c3 a package per publisher; a fork must rebuild; the package differs from the source people read [both, diagnostic: yes]
O3 Attitudes maps local/<slug> kinds to the installed mod.
   + a5 one repository changes [claude, diagnostic: yes]
   - c4 weakens the ownership check; two publishers with one slug collide [claude, attitudes store TECHNICAL "two publishers with the same slug keep distinct kinds", diagnostic: yes]
Positions, blind: party 1 O1, party 2 O1.
```

## Round 1: Claude
Strongest case for O2: the released package shows its names to anyone who reads it, and the equality check stops a wrong install at once. Strongest case for O3: one repository changes, and every published mod works the same day. It fails on attitudes' rule that two publishers with one slug keep distinct kinds.
Strongest objection to O1: c2, a missed comparison fails quietly. Accepted, and answered by one behaviour check per mod under a publisher's name. Choice: O1, unchanged; from Codex: ranking, not triage, builds the comparer's voice.

## Round 1: Codex
1. **Strongest alternative: O2.** Publish-time generation makes names inspectable in the released artifact, adds little runtime machinery, and avoids new interface reads. Its equality check catches a package installed under the wrong identity. For a single publisher with a reliable release pipeline, this is attractive. Its decisive disadvantage is requiring a different build for every publisher.

2. **Strongest objection to O1:** successful declaration does not prove correct behavior. A forgotten comparison can silently exclude a valid statement, mislabel its author, or prevent retraction. Existing examples include rating’s [page voice filters](rating/ui-src/src/App.tsx:291) and triage’s [constructed ranking taker](triage/logic/src/lib.rs:3156). “Derive names dynamically” is insufficient without proving every consumer uses them.

3. **c1: accepted cost.** The added reads become compatibility commitments once consumers use them. Keep them narrow, typed, fallible, and documented; they confer no authority.

   **c2: accepted cost, not rebutted.** Central construction reduces duplication but cannot establish completeness. The behavioral checks below must block release if they fail. I have inspected the current contracts and code, not executed or established those proofs.

4. **I still choose O1.** One artifact can retain local behavior and work under different publishers while preserving attitudes’ exact ownership rule. Attitudes already [requires a declared write kind’s owner to equal the authenticated caller](attitudes/design/store/TECHNICAL.md:373). O3 compromises that property; O2 makes publisher identity a build concern.

5. **Requirements binding all four mods:**

   - Derive owned kinds, voices, and identity-bearing sources exclusively from host `caller.self-identity`, which identifies the [executing mod](watane/host/runtime/TECHNICAL.md:367). Preserve immediate-caller identity separately for attribution and authorization. Failure refuses dependent operations without effects or fallback.
   - Pages obtain names from their own logic. Triage obtains the comparer voice from its linked ranking provider for the requested role/profile; ranking owns construction and rejects invalid combinations. Neither consumer guesses a publisher.
   - Declarations, filters, counting, retractions, provenance, page matching, caches, and replay share that naming contract. Cached names cannot survive a change of identity or provider binding.
   - Bind only designated identity fields in shipped recording templates when loading/exporting. Never broadly rewrite arbitrary text, foreign identities, or existing stored records. Preserve local names byte-for-byte; update WIT copies and TECHNICAL limits.

   Run each check locally and under two publishers, including two installations sharing a slug:

   - **Rating:** write a role assessment, verify its score contribution and page attribution, mute it, then retract it; assert each resulting count.
   - **Ranking:** obtain its comparer voice, bind/export/replay its shipped cassette, and verify the exact owned kind, role/profile voice, counted result, and next-pair progression.
   - **Deliberation:** create and reload a question with labelled judge results; verify page discovery, attribution, and the answer change when that judge is excluded.
   - **Triage:** use ranking from a different publisher than triage; run successive comparisons and carry a deliberation answer into rating. Verify completed pairs disappear and carried rows receive triage’s actual attribution.

6. **Yes, either read can return a false name.** Provider output is not host authentication. A dishonest ranking can misdirect selection or counting; dishonest page logic can mislead its page. That matters for correctness and presentation. It must never grant access or establish authenticated provenance: attitudes must continue deriving ownership and voices from the actual host caller.

## The six conditions
1. Same option: yes. 2. No change of choice: yes. 3. Cons rebutted or accepted: yes (c1, c2 accepted by both). 4. VISION kept, no Door H: yes. 5. Facts backed: yes (attitudes `checked_declaration`; watane:host 0.2.0 `self-identity`; host tests install a signed release with a throwaway key). 6. Steelmanned: yes (O2 by both, O3 by Claude).

Undo: revert per mod; stored data keeps its names.
