import { musicbrainzArtist } from "../../../../../integrations/src/musicbrainz/payload.ts";

export const NO_ARTIST = "No artist";

export type ArtistViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name: string;
      image?: string;
      detail?: string;
    };

export function artistViewModel(payload: unknown): ArtistViewModel {
  const artist = musicbrainzArtist(payload);
  if (artist == null) {
    return { empty: true, title: NO_ARTIST };
  }
  const parts: string[] = [];
  if (artist.type !== undefined) {
    parts.push(artist.type);
  }
  if (artist.country !== undefined) {
    parts.push(artist.country);
  }
  const model: {
    empty: false;
    title: string;
    name: string;
    image?: string;
    detail?: string;
  } = { empty: false, title: "", name: artist.name };
  if (artist.image !== undefined) {
    model.image = artist.image;
  }
  if (parts.length > 0) {
    model.detail = parts.join(" · ");
  }
  return model;
}
