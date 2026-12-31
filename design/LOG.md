# Ranking: spec log

Newest entries first. Records: why a document reads as it does; never cited as a rule.

## 2026-12-30: ranking 0.2.1 release note

If you installed Ranking 0.2.0 from a publisher, you could not create a ranking; this update fixes that.
Update Attitudes first, then Ranking: Ranking 0.2.1 needs Attitudes 0.2.1 to start.
Rankings you saved locally keep their entries, comparisons, drafts, approvals, and enabled roles.
What you choose on Ranking's page now counts at once as yours, without confirming a draft in Attitudes.
If you approved Ranking before this update, choose “Let it state as you” once in Attitudes for each space where you use it.
Until then the page cannot save comparisons, pins, tiers or priors, or retract them; everything else works. Drafts you made before the update still wait in Attitudes for you to confirm.
With a new published install, approve Ranking once; that approval already covers choices on its page.
Counted choices now offer a nearby Retract action, and save notices appear beside the controls you used.

For mod makers: C3 0.2.1 adds direct statements, attribution, agent-set replacement/read-back, worklist filters, and role voice; 0.2.0 imports still link.
Direct self calls need fresh consent for older approvals; new approvals include it.

## 2026-12-30: one mod agent set per ranking

The S647 sketch, for triage T12b after attitudes S646, requires one atomic
replacement and one change event for up to 140 priors and preferences. F-AGT-8
adds this to the existing direct-statement behavior. Ranking passes the host's
caller identity to C1 and uses C1's bounded replacement; it does not add a
freshness token because triage runs one pass at a time. The C1 changed echo is
the sole order notification. The preflight before pair creation cannot prevent
an orphan pair if the final C1 write is refused after authority changes. After
S650, its owned kinds and voice use ranking's installed identity; the caller's
name remains the separate source and named-mod claim.

## 2026-12-30: installed identity for ranking

The host's executing-mod identity is the authority for ranking's owned names. The page reads the owner from a ranking subject id returned by ranking and reads enabled role voices from the new API. It leaves its own prior's source empty so the logic supplies the installed source. This keeps local homes byte-identical while a published install uses its publisher name. The cassette download binds its two owned identity fields when a demo seed needs owner replay. Immediate-caller identity remains a separate governance and attribution input.

## 2026-12-22: page and mod statements count without a confirm

The human (Merlijn, in the project thread, on a voice call; "bot" is most likely "mod"): "a bot is in essence just a small application. You don't need a kind of generalized principle that is enforced across all bots that it has to prove that it is my voice. That could be a later addition, maybe, um, but for the most part, every mod should just offer an API or tool API so that um, mods can interact with each other. They can integrate, and it is to a human being evaluate whether a particular integration is or not." And: "so the general notion of voice is not necessary." And, earlier the same call: "why should agent evaluation be a draft state? It's just what the agent thinks, and that's fine."

- F-AGT-7 added (must, said): what a person states on the page, and what an approved mod states as a person or an agent, counts at once.
- F-PRF-6 changed (must, said): another mod's prior may be an agent's. Inferred from the people-first rule of 2026-12-18: the creator's own prior wins there.
- F-SHW-K1: "draft a pin" became "pin".
- unchanged: F-AGT-2 and F-AGT-6, an outside coding agent still drafts through the toolset. The human's words do not name it.
- deferred: F-AGT-7 and F-PRF-6 in TECHNICAL, Not designed yet.
- split check: none (no requirement moved).

## 2026-12-14: adopted by spec-adopt; split check; history out; vision proposals

The human (Merlijn, project thread): "I would rather have it done consistently. So, It's fine to try it as a pilot, but then we immediately need to test it, and if it's successful, we should implement it across everything." And: "I want you to do the same what you just did now for the host module for all modules and all mods."

- adopted: `[spec] levels` and `records` in `factory/config.toml`; non-goals given ids VB1 to VB5; each FUNCTIONAL area serves goals; each TECHNICAL section has `Realises:`.
- goal ids renamed (Merlijn decided 2026-12-14 to rename goal ids that are not V-shaped, keeping each number): V1 was A1, V2 was A2, V3 was A3, V4 was A4, V5 was A5, V6 was A6, V7 was A7, V8 was A8.
- citations of attitudes ids written as attitudes `<id>`.
- the page requirements F-APP-K1 to F-APP-K4 and F-SHW-K1 to F-SHW-K5 keep their ids; spec-lint does not read that shape, so it cannot check them.
- history out: slice ids, issue numbers, plan step names and dates removed from FUNCTIONAL and TECHNICAL; plan facts moved to NOTES.md; section 8 (rulings) becomes a Decisions table under the same number; section 9 renamed "Known limits"; FUNCTIONAL section 4 (open questions, which pointed at ruled ones) becomes Later, holding the own-voice delegation that F-AGT-2 and F-AGT-4 said would come.
- F-AGT-1 and TECHNICAL 6 and 9 corrected to attitudes as it is: a dropped role turn's claim stops blocking another taker at once (attitudes section 5), no longer after a 60 s TTL.
- split check: none (coupling). The fit, fusion and top-k (sections 3 and 4) are read by the worklist of section 5, which scores pairs by the fit's p_ij and the top-k intervals, so they change together; the demo has no requirements of its own.
- proposed for VISION (answer: pending): the VISION on the template (statement, Why, Goals, Non-goals, Trade-offs, Priorities, Success, Later): a new statement; Why without paths, prototype file names, "L3" and "L4", and "as calls or as tools"; V2 and the non-goals without citations and engine names; "Order of work" as Priorities without steps, engine names or links; a new trade-off "V2 beats V6 when a faster or more adaptive engine would make the order depend on arrival"; new Success and Later sections.
