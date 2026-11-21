/**
 * Last.fm recent tracks and top artists.
 * No HTTP. Omitted play counts stay omitted. Explicit 0 is kept.
 */
import * as z from "zod";

export type LastfmArtist = {
  name: string;
  playcount?: number;
};

export type LastfmDump = {
  user: string;
  scrobbleValues: readonly number[];
  artists: readonly LastfmArtist[];
};

const TrackSchema = z.object({
  name: z.string().nullish(),
  playcount: z.union([z.number(), z.string()]).nullish(),
});

const ArtistSchema = z.object({
  name: z.string(),
  playcount: z.union([z.number(), z.string()]).nullish(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (value != null && typeof value === "object") {
    return [value];
  }
  return [];
}

/** Numeric string or number. Blank and non-numeric strings are omitted, not 0. */
export function readLastfmCount(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return undefined;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readArtist(raw: unknown): LastfmArtist | null {
  const parsed = ArtistSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const name = parsed.data.name.trim();
  if (name.length < 1) {
    return null;
  }
  const artist: LastfmArtist = { name };
  const playcount = readLastfmCount(parsed.data.playcount);
  if (playcount !== undefined) {
    artist.playcount = playcount;
  }
  return artist;
}

/**
 * user.getrecenttracks.
 * Null is an error envelope or a missing recenttracks object.
 * An empty list means the payload had no numeric scrobble field.
 */
export function parseLastfmRecent(raw: unknown): number[] | null {
  const record = asRecord(raw);
  if (record == null || "error" in record) {
    return null;
  }
  const recent = asRecord(record.recenttracks);
  if (recent == null) {
    return null;
  }
  const values: number[] = [];
  for (const item of asList(recent.track)) {
    const parsed = TrackSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const playcount = readLastfmCount(parsed.data.playcount);
    if (playcount !== undefined) {
      values.push(playcount);
    }
  }
  if (values.length > 0) {
    return values;
  }
  const attr = asRecord(recent["@attr"]);
  const total = readLastfmCount(attr?.total);
  if (total !== undefined) {
    return [total];
  }
  return [];
}

/** user.gettopartists. Null is an error envelope or a missing topartists object. */
export function parseLastfmArtists(raw: unknown): LastfmArtist[] | null {
  const record = asRecord(raw);
  if (record == null || "error" in record) {
    return null;
  }
  const top = asRecord(record.topartists);
  if (top == null) {
    return null;
  }
  const artists: LastfmArtist[] = [];
  for (const item of asList(top.artist)) {
    const artist = readArtist(item);
    if (artist != null) {
      artists.push(artist);
    }
  }
  return artists;
}

export function lastfmScrobbles(payload: unknown): number[] | undefined {
  const values = asRecord(payload)?.scrobbleValues;
  if (!Array.isArray(values)) {
    return undefined;
  }
  const numbers: number[] = [];
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      numbers.push(value);
    }
  }
  return numbers;
}

export function lastfmArtists(payload: unknown): LastfmArtist[] {
  const artists = asRecord(payload)?.artists;
  if (!Array.isArray(artists)) {
    return [];
  }
  const rows: LastfmArtist[] = [];
  for (const item of artists) {
    const artist = readArtist(item);
    if (artist != null) {
      rows.push(artist);
    }
  }
  return rows;
}
