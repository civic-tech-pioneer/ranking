# Scripted Cr-async provider

Copy this folder into a consumer test's temporary mod tree as `ranking`, then
point that consumer's `.watane-dev.json` `local_providers.ranking` at it. It
exports `mods:ranking/api@0.2.0` and the `order-changed` outlet with no
attitudes or agent provider.

Use the mock page call `script.set-order` with a ranking id and a list of
Cr-async `row` records. `api.order`, `top`, `standings`, and `entries` read
those rows. Use `script.set-pairs` with Cr-async `pair` records for
`api.next-pairs`. Either setter emits `order-changed`; `script.clear` resets
both lists. `api.open-ranking` returns `ranking:<space>` so a consumer can
open a board before installing its rows. `prefer`, `prior`, and `tier` return
`draft:scripted`; `role-turn` returns `attitude:scripted`.

`tests/script.json` checks the script controls and async reads. This fixture
isolates a consumer's mapping and event handling; use ranking's live
integration tests for scoring, permissions, and role turns.
