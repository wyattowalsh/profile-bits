# @profile-bits/bits

Shared Takumi-safe widget UI index. Not a plugin and not a yaml layer. Users never put `bits:` in `.github/profile-bits.yml`.

v0 exports start at `Theme` and continue through `CenterBox`. `BIT_EXPORTS` is the source of truth. Do not add Dialog, Toast, Popover, Dropdown, or Command. `Cover` is not an export. `Image` is the cover primitive.

Rules: `div`/`span`/`img` + `tw`/`style`/`className` only. No `react-dom`, no `useEffect`, no portals, no `document`.

## Additional card bits

Use the existing shared primitives for recurring card shapes. The source of truth is `BIT_EXPORTS`, and `/generate/bits` has a rendered sample for each entry.

- Metrics and comparison use `Sparkline`, `Meter`, `Duration`, `Relative`, `Delta`, `Ordinal`, `StackBar`, `Compare`, `Rating`, and `Ring`.
- Editorial and structured content use `Quote`, `Timeline`, `Figure`, `Table`, `Code`, `Callout`, `KeyValue`, and `Banner`.
- Context and layout use `Empty`, `Legend`, `Dot`, `Strip`, `Wrap`, `AvatarStack`, `Eyebrow`, and `Status`.

## Chip

Two APIs in `src/Chip.tsx` (both complete; barrel export in `src/index.ts`). Completing Chip inventories both, then stops as complete-existing if source+export exist.

| API | Shape | Used by |
| --- | --- | --- |
| Children-only | `<Chip>followers</Chip>` | github `stats` / `languages` (bit-identical) |
| Split | `{ label, message, messageColor? }` | http `chips` widget |

Split: pill `borderRadius` 999. Missing `messageColor` → theme `accent`. Message ink via `readableInk(fill)`. Do not wrap `Stat` for split. Tests in `src/index.test.ts`.

In-card Chip (children-only or split `label`+`message`) is `author-bit`, not Shields; never yaml `bits:`.

- Split Chip message ink uses `readableInk` from `@profile-bits/themes` (not hardcoded white). Bits consume `ThemePalette` / context only; no flavor hex maps.
