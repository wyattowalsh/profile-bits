# @profile-bits/action

GitHub Action runtime. Root `action.yml` is **thin** Marketplace inputs; widget options live in `.github/profile-bits.yml`.

## Thin inputs

`user`, `github_token`, `committer_token`, `config`, `output_action` (`none` | `commit` | `pull-request` | `gist`), `dry_run`, optional `format`/`theme`/`output_pair`/`animated`, optional `plugin_github`, optional `wakatime_token` (no default; required only when yaml `plugins.wakatime` is present — pack-gated in the engine, not at `loadConfig`), optional `http_token_env` (env **name**, no default), optional `spotify_token` (no default), optional `steam_token` (no default). Empty/`""` `github_token` ≠ omitted → **fail job**. Empty `wakatime_token` with the wakatime pack on → **fail job**. Empty `spotify_token` or `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` with the spotify pack on → **fail job** before fetch (`decideSpotifyToken`). Empty `steam_token` with the steam pack on → **fail job** before fetch. Pack off does not require `wakatime_token`, `spotify_token`, or `steam_token`. Yaml `token_env` is an env **name** (http pattern), not a token value, and is not `INPUT_*`. No `plugin_wakatime`, `plugin_rss`, `plugin_http`, `plugin_spotify`, or `plugin_steam` bool. LeetCode and chess have no Action token.

`runs.using: node24` only. `main: dist/index.js`.

## Theme pairing

- `themeMembersFor` / `output_pair: true` writes `{filename}` = light member and `{filename}-dark` = dark member; `false` writes the selected flavor only.
- Action `theme` input is a named catalog id only (`theme: custom` as an Action input fails).
- No flattened color inputs. Never unauthenticated GitHub.

## Json enablement

Yaml `plugins.http.widgets.json` (required https `url`) enables widget `json` independently of github. Yaml `plugins.http.widgets.chips` (required `preset` + `types`; no `url`/`headers`/`bits`) enables widget `chips` independently of github. `plugins.http: {}` is widget-less and does not auto-enable json or chips. No `plugin_http` bool and no flattened `plugin_http_*` / `plugin_http_chips_*` inputs.

`http_token_env` is the **name** of a raw process env var (not `INPUT_*`). `runMain` looks up `env[http_token_env]`. Unset/whitespace name → no `Authorization`. Named env empty/whitespace/unset → json `fail_widget`. Auth is optional.

Http-only yaml where json or chips do not render fails the job (`fail_job`) unless `allow_skipped: true`. Json or chips `fail_widget` in a mixed github+http run still writes successful github blobs. `github_token` is still required.

Engine enumerates every widget present on the parsed config: github `demo`, `stats`, `languages`, `repo`, `top-repos`, `contributions`; wakatime `coding`, `editors`, `projects`, `os`, `langs`; rss `feed`, `latest`; http `json`, `chips`; spotify `now-playing`, `top`; leetcode `solved`, `heatmap`; chess `ratings`, `game`; steam `player`, `recent`. GitHub with no widget list still enables only `stats` and `languages`. Existing `createHttpClient` — no second http client. Steam uses the steam client (`?key=`, never Bearer). Chess.com is first; Lichess runs only on chess.com HTTP 404. One `fail_widget` does not fail the job when another widget rendered. `allow_skipped` still governs all-github-skipped and http-only failure. No flattened `plugin_github_repo_*` Action inputs.

## Ports

- `src/engine.ts` is a fetch/render **port**: no HTTP, no `createHttpClient` / `createWakatimeClient` / elbow client constructors. Engine schedules every widget present on the parsed config (github `demo`, `stats`, `languages`, `repo`, `top-repos`, `contributions`; wakatime `coding`, `editors`, `projects`, `os`, `langs`; rss `feed`, `latest`; http `json`, `chips`; spotify `now-playing`, `top`; leetcode `solved`, `heatmap`; chess `ratings`, `game`; steam `player`, `recent`). `main.ts` injects `renderWidget` (join `render.ts` coding/github dispatcher with json and chips compose plus feed — do not put rss/http ids in `render.ts`). Elbow renderers live in `src/packs/` and are reached from `createRenderWidgetFromClients`. `runEngine(loaded, { renderWidget, probeCapabilities, tokenClass, writeFiles, output })`. Publish probe is **token-class**, not widget-gated. If a github crawl client exists, use `github.capabilities` / `github.tokenClass`. Else `publishProbeFromGithubToken(github_token)` via exported `inferGithubTokenClass` — no `createGithubClient`, no `GET /user`. `canGist` iff `user_pat`; `canPrivate`/`canContributions` stay false. Constructing `createGithubClient` remains widget-gated (`demo`, `stats`, `languages`, `repo`, `top-repos`, `contributions`). Do not rewrite `git.ts` / `gist.ts`. WakaTime-only gist and PAT skip-ci must work.
- One shared WakaTime client per run when yaml `plugins.wakatime` is on (`createActionClients`); never construct when the pack is off. One GitHub client per run when any github widget is on. One Spotify client per run when the spotify pack is on and `decideSpotifyToken` is `render`; missing refresh token or client credentials leaves the client unconstructed and the engine `fail_job`s before fetch. One Steam client per run when the steam pack is on and `steam_token` (or yaml `token_env`) is present; missing token is `fail_job` before fetch. One LeetCode client per run when that pack is on (no Action token). Chess.com then Lichess-on-404 is one load per run inside the chess render adapter. One `createHttpClient({ token })` per run (omit `fetch` so pinned HTTPS GET runs; never `fetch: globalThis.fetch` in production).
- `src/engine.ts` + `src/output.ts` own the commit/gist **interface**.
- `src/git.ts` and `src/gist.ts` **implement** those ports. They do not edit `engine.ts` / `main.ts`.
- Gist is SVG-only and requires `canGist`. Action commits widget files only — it does **not** patch `README.md`.
- Rss Action render lives in `render-feed.ts` (`feed` and `latest`); one `createRssClient()` per run; rss `fail_widget` does not fail the job; no `plugin_rss` bool. WakaTime slices (`editors`, `projects`, `os`, `langs`) share that pack's one client. GitHub `top-repos` and `contributions` share the github client. `renderContributionsSvg` and `renderTopReposSvg` come from `@profile-bits/plugins`. Elbow render functions are imported from their plugin source modules. Do not add those symbols to `packages/plugins/src/index.ts`.
- Languages payload attaches GraphQL `nodes(ids:)` byte weights (batches of 100) from REST-ordered ids. Demo and repo skip the user crawl (client). Do not REST `/languages`. No flattened `plugin_github_repo_*` Action inputs.
- **F6:** yaml `api_domain` is secret-adjacent (Wakapi receives RFC Basic `key:`). Hostname-only SSRF remains; do not denylist non-`wakatime.com` hosts.
- **F7:** `api.wakatime.com` uses the Wakapi compat path (likely 404 `fail_widget`). Default host stays `wakatime.com`. Do not rewrite Cloud onto `api.wakatime.com`.

## Bundle

ncc **`--external @takumi-rs/core`** (and wasm). Never inline `.node`. Copy gnu `.node` + `takumi_wasm_bg.wasm` into `dist/` with the loader’s require graph. `dist/` is gitignored on `main`. Do not import Takumi from the Action; widgets go through `@profile-bits/renderer`.
