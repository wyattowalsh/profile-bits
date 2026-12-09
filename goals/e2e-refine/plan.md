# Audited e2e-refine plan record

Waves 1–3 landed, and wave 4 completed the twenty-six useful bits, docs samples, and Steam recent playtime via `Duration`. The [current OpenSpec contracts](../../openspec/specs/) and active change folders supersede this execution plan. [Useful-bits checklist](../../openspec/changes/useful-bits/tasks.md)

## Audit at planning time

The previous `plan.md` was a fan-out graph for work that has since landed. Treating it as the next execution order would dual-write files that already exist.

| Claim in the old plan | Observed at the audit |
| --- | --- |
| Wave 1 still has to build the four-pack playground | `apps/docs` serves github, wakatime, rss, and http. `docs-full-catalog-playground` is archived. |
| Wave 2 still has to widen github, wakatime, and rss | `widen-github`, `widen-wakatime`, and `widen-rss` are archived. `widen-http` is still an open change. |
| Wave 2 still has to add `oauth-refresh` and `query-key` | Both are archived. Spotify and Steam clients exist. |
| Wave 3 still has to add spotify, leetcode, chess, and steam | All four packs, their widgets, and `chesscom` / `lichess` are in `FIRST_PARTY_*`. |
| Wave 3 still has to add Image, Heatmap, Board, Icon, Grid, List, and Time | All seven are in `BIT_EXPORTS` with sources and `/generate/bits` samples. |
| `readme-card-bits` is spec-only and must not land sources | Tasks 3.1–3.3 are checked and the sources exist. The change is still unarchived, and its spec still says W3-B-01 must not create those files. Do not re-apply that change. |
| DESIGN.md and `packages/bits/AGENTS.md` describe eleven bits | They described eleven after eighteen had shipped. This revision names the useful set as well. `packages/core/AGENTS.md` still describes the pre-elbow schema freeze; live `types.ts` is the catalog. |

What the old plan got right, and what this revision keeps:

- Same-file writers stay sequential. One implementer owns a node and its tests.
- OpenSpec before a new public id. This wave does not add a pack, widget, or integration id.
- Bits are a barrier. Packs do not invent private copies of a trend, a duration, or a table.
- Lock-auditor checks stay in force (below). They are not a reason to reopen landed dumps.

## Critique

The coarse plan under-counted two kinds of drift.

1. **It froze the graph after the code moved.** Rank tables still assigned `packages/integrations/src/github/**` and `packages/bits/src/Image.tsx` to future agents. A second writer on those trees would fight the landed clients and the landed bits.
2. **It stopped the vocabulary at seven names.** Image, Heatmap, Board, Icon, Grid, List, and Time cover covers, calendars, chess, marks, generic cells, title/meta rows, and absolute timestamps. They do not cover a series, a duration, a relative age, a signed change, a rank, a quote, a rail, an empty state, a captioned figure, a table, a stacked share, a two-sided split, a legend, a code line, a callout, a status dot, a rating, a one-row strip, a wrap, a ring, an avatar pile, a one-line pair, a banner, an eyebrow, or a status label. Widgets were starting to fake those with `Stat` and string concatenation. Steam recent rendered `1.5 h` as a `Stat` value and repeated the game name when hours were missing.

Refused, with the same reasons as before:

- `Dialog`, `Toast`, `Popover`, `Dropdown`, `Command` need portals, `document`, or `useEffect`.
- `Cover` is `Image`. `Avatar` stays the circle.
- New packs beyond live `FIRST_PARTY_PLUGIN_IDS` (Codeforces, AniList, Last.fm, and the rest of `backlog.md`).
- Flattened `plugin_<plugin>_<widget>_<option>` inputs.
- Unauthenticated GitHub, REST `/languages`, Playwright in the Action, tagging `v1` at `main`.
- `POST /api/preview` as a public embed API.

`Grid` still uses `display: grid`. Useful bits use flex so their marks do not depend on grid support in Takumi. Do not rewrite `Grid` in this wave; its tests lock `gridTemplateColumns`.

## Wave 4 · useful bits

Implementation and focused verification are complete. The wave used a single owner for `packages/bits/src/index.ts`.

| Bit | Job | Not |
| --- | --- | --- |
| `Sparkline` | Column series scaled to the peak | `Bar` (one percent) |
| `Meter` | Track plus the numeric value. `max` default 100 | `Bar` (no value text) |
| `Duration` | `45s`, `1m 30s`, `1h 1m`, `1d 1h` from seconds | `Time` |
| `Relative` | Age of `value` against injected `now` | `Date.now()` inside the bit |
| `Delta` | Signed change. Positive accent, negative text, zero muted | `Stat` |
| `Ordinal` | `#12`. Invalid rank is an em dash | a raw string |
| `Quote` | Muted body and optional attribution | `Text` alone |
| `Timeline` | Dot, title, optional meta | `List` |
| `Empty` | Centered muted message. The widget owns the exact string | inventing `0` |
| `Figure` | Rectangular `Image` plus caption | `Avatar` |
| `Table` | Header and string cells | `Grid` |
| `StackBar` | One track, shares by value, accent toward muted | a column of `Bar`s |
| `Compare` | Two labels and a split track | two `Stat`s |
| `Legend` | Swatches using the same stops as `StackBar` | flavor hex |
| `Code` | Padded card block, radius 3 | a font-family outside the theme |
| `Callout` | 3px accent rule plus text | an overlay |
| `Dot` | Circle. Tone is accent, muted, border, or text | `Icon` |
| `Rating` | Star row, default 5 | a numeric `Stat` |
| `Strip` | One row of intensity cells | 7-row `Heatmap` |
| `Wrap` | Wrapping row, gap 8 | `Row` (no wrap) |
| `Ring` | Circled value, 2px accent stroke | `Stat` |
| `AvatarStack` | Overlapping circles and `+N` | one `Avatar` |
| `KeyValue` | Single-line label and value | stacked `Stat` |
| `Banner` | Full-width accent strip, `readableInk` | `Chip` |
| `Eyebrow` | Uppercase muted kicker | `Muted` without the case |
| `Status` | `Dot` plus a short label | a pill `Chip` |

Color rule: host `ThemePalette` only. No new hue, no `boxShadow`, no `react-dom`, no `document`.

The cards use the shared bits where their data supports the presentation. WakaTime uses `Duration` and an available `Sparkline`, and LeetCode solved pairs `Stat` counts with a difficulty `StackBar`. GitHub contributions uses `Empty`, and top repos uses one list. RSS `latest` uses `Relative` with an explicit clock. Steam recent uses `Duration`, chess ratings show a `Delta` when current and peak differ, and Spotify top tracks use `Ordinal`.

Docs: `PREVIEW_BIT_IDS` and `/generate/bits` samples include the set. Samples are layout preview, not an embed API.

## File locks

| Lock | Owner |
| --- | --- |
| `packages/bits/src/<Useful>.tsx`, `index.ts`, `useful-bits.test.ts` | this wave |
| `apps/docs` bit sample list | this wave, after the barrel |
| `packages/plugins/src/steam/widgets/recent/widget.tsx` and steam `bitsUsed` | this wave |
| Frozen 11 sources | nobody |
| `packages/core/src/types.ts` `FIRST_PARTY_*` | nobody in this wave |
| `readme-card-bits` | do not re-apply |

## Verify

```bash
pnpm exec openspec validate --strict --type change useful-bits
pnpm exec vitest run packages/bits/src/useful-bits.test.ts packages/bits/src/index.test.ts scripts/useful-bits.test.ts packages/plugins/src/steam/plugin.test.ts apps/docs/src/generate/bit-samples.test.ts apps/docs/app/generate/bits/page.test.ts
```

Lock-auditor, still read-only:

- no `plugin_<plugin>_<widget>_<option>`
- no unauthenticated GitHub
- no REST `/repos/{owner}/{repo}/languages`
- no Playwright in `packages/action`
- GET `/api/preview` 405; POST is not an embed API
- never tag `v1` at `main`
- CLI `output_action` default `none`; Action default `commit`
- no `npx skills add`

## Follow-up status

- The implemented `useful-bits` change still holds the deltas for its OpenSpec closeout.
- `widen-http` and `readme-card-bits` are archived, with their requirements in the current contracts.
- Hosted release and Marketplace publication follow the [release checklist](../../openspec/changes/marketplace-release/tasks.md).
- The live [registry](../../packages/core/src/types.ts) defines shipped packs. Further bit names and public ids require OpenSpec.
