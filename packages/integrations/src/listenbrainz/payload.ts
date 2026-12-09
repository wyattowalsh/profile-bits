/**
 * ListenBrainz listen-count and listens payloads. No HTTP.
 */
import * as z from "zod";

export type ListenTrack = {
  title: string;
  meta?: string;
};

export type ListenbrainzDump = {
  user: string;
  listenCount?: number;
  tracks: readonly ListenTrack[];
};

const CountSchema = z.object({
  payload: z.object({
    count: z.number().finite().nullish(),
  }),
});

const ListenSchema = z.object({
  listened_at: z.number().finite().nullish(),
  track_metadata: z
    .object({
      artist_name: z.string().nullish(),
      track_name: z.string().nullish(),
    })
    .nullish(),
});

function clean(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function count(value: number | null | undefined): number | undefined {
  if (value == null || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/**
 * listen-count body.
 * Null is a failed envelope. Undefined means count was omitted. Zero stays zero.
 */
export function parseListenCount(raw: unknown): number | null | undefined {
  const parsed = CountSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  if (parsed.data.payload.count == null) {
    return undefined;
  }
  const value = count(parsed.data.payload.count);
  return value === undefined ? null : value;
}

/** listens body. Null is a failed envelope. An empty list is a quiet user. */
export function parseListenTracks(raw: unknown): ListenTrack[] | null {
  const listens = asRecord(asRecord(raw)?.payload)?.listens;
  if (!Array.isArray(listens)) {
    return null;
  }
  const tracks: ListenTrack[] = [];
  for (const item of listens) {
    const parsed = ListenSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const title = clean(parsed.data.track_metadata?.track_name);
    if (title === undefined) {
      continue;
    }
    const track: ListenTrack = { title };
    const artist = clean(parsed.data.track_metadata?.artist_name);
    if (artist !== undefined) {
      track.meta = artist;
    }
    tracks.push(track);
  }
  return tracks;
}

export function listenCount(payload: unknown): number | undefined {
  const value = asRecord(payload)?.listenCount;
  if (typeof value !== "number") {
    return undefined;
  }
  return count(value);
}

export function listenTracks(payload: unknown): ListenTrack[] {
  const tracks = asRecord(payload)?.tracks;
  if (!Array.isArray(tracks)) {
    return [];
  }
  const rows: ListenTrack[] = [];
  for (const item of tracks) {
    const record = asRecord(item);
    const title = clean(
      typeof record?.title === "string" ? record.title : undefined,
    );
    if (title === undefined) {
      continue;
    }
    const row: ListenTrack = { title };
    const meta = clean(
      typeof record?.meta === "string" ? record.meta : undefined,
    );
    if (meta !== undefined) {
      row.meta = meta;
    }
    rows.push(row);
  }
  return rows;
}
