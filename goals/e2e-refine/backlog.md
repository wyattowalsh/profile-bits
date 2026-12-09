# Historical e2e-refine backlog

This list records deferred ideas from the original e2e-refine planning snapshot. The [current registry](../../packages/core/src/types.ts) records which packs shipped since the snapshot. Active implementation work follows the current OpenSpec changes.

The useful bit wave, covering Sparkline through Status, is complete. [Implementation checklist](../../openspec/changes/useful-bits/tasks.md)

- Codeforces, AniList, Last.fm, YouTube, Stack Overflow, Strava, Bluesky, Twitch, Codewars, Mastodon as first-party packs
- YouTube subscribers / Twitch live as extra `http` chips types
- Hashnode / Dev.to / Medium as `rss` feeds
- npm / docker as chips (npm already ships)
- Twitter/X (paid/hostile API; do not scrape login walls)
- GitHub streak/trophy/snake as a **new integration** (they stay on `github` after Heatmap)
- Expanding `http` json to POST + query-key (would fake packs and blow the 3-line GET dump story)
- `og.png` social still
- Playwright in the Action
- Fifth pack without OpenSpec
- Flattened `plugin_*_*_*` Action inputs
- Dialog / Toast / Popover / Dropdown / Command in `packages/bits`
- Heartbeats / durations in the WakaTime dump (PII / volume)
- Native Hakatime
- Promoting `lastfm` into N unless Spotify OAuth is deferred
