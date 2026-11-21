import { exercismTracks } from "../../../../../integrations/src/exercism/payload.ts";

export const NO_TRACKS = "No tracks";

export type TrackItem = { readonly title: string; readonly meta?: string };

export type TracksViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly TrackItem[] };

export function tracksViewModel(payload: unknown): TracksViewModel {
  const tracks = exercismTracks(payload);
  if (tracks.length < 1) {
    return { empty: true, title: NO_TRACKS };
  }
  const items: TrackItem[] = [];
  for (const track of tracks.slice(0, 5)) {
    if (track.completed !== undefined && track.total !== undefined) {
      items.push({
        title: track.title,
        meta: `${String(track.completed)}/${String(track.total)}`,
      });
    } else if (track.completed !== undefined) {
      items.push({ title: track.title, meta: String(track.completed) });
    } else {
      items.push({ title: track.title });
    }
  }
  return { empty: false, title: "", items };
}
