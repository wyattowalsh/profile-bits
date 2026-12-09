import { lastfmArtists } from "../../../../../integrations/src/lastfm/payload.ts";

export const NO_ARTISTS = "No artists";

export type ArtistsViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      items: readonly { title: string; meta?: string }[];
    };

export function artistsViewModel(payload: unknown): ArtistsViewModel {
  const artists = lastfmArtists(payload);
  if (artists.length < 1) {
    return { empty: true, title: NO_ARTISTS };
  }
  return {
    empty: false,
    title: "",
    items: artists.map((artist) =>
      artist.playcount === undefined
        ? { title: artist.name }
        : { title: artist.name, meta: String(artist.playcount) },
    ),
  };
}
