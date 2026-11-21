import { lastfmScrobbles } from "../../../../../integrations/src/lastfm/payload.ts";

export const NO_SCROBBLES = "No scrobbles";

export type ScrobblesViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function scrobblesViewModel(payload: unknown): ScrobblesViewModel {
  const values = lastfmScrobbles(payload);
  if (values === undefined || values.length < 1) {
    return { empty: true, title: NO_SCROBBLES };
  }
  return { empty: false, title: "", values };
}
