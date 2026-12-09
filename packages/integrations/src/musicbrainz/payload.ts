/**
 * MusicBrainz artist payload.
 * Widgets select the artist and releases from the normalized dump. No HTTP.
 */

export type MusicbrainzArtist = {
  id: string;
  name: string;
  type?: string;
  country?: string;
  image?: string;
};

export type MusicbrainzRelease = {
  title: string;
  date?: string;
};

export type MusicbrainzDump = {
  artist: MusicbrainzArtist;
  releases: readonly MusicbrainzRelease[];
};

const RELEASE_CAP = 20;
const MBID =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function httpsUrl(value: unknown): string | undefined {
  const text = cleanText(value);
  if (text === undefined || !text.startsWith("https://")) {
    return undefined;
  }
  return text;
}

function readRelease(raw: unknown): MusicbrainzRelease | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const title = cleanText(record.title);
  if (title === undefined) {
    return null;
  }
  const release: MusicbrainzRelease = { title };
  const date =
    cleanText(record.date) ?? cleanText(record["first-release-date"]);
  if (date !== undefined) {
    release.date = date;
  }
  return release;
}

function readReleases(raw: unknown): MusicbrainzRelease[] | null {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    return null;
  }
  const rows: MusicbrainzRelease[] = [];
  for (const item of raw) {
    if (rows.length >= RELEASE_CAP) {
      break;
    }
    const release = readRelease(item);
    if (release != null) {
      rows.push(release);
    }
  }
  return rows;
}

/** Artist lookup. Null is an empty identity or a failed releases list. */
export function parseMusicbrainzArtist(raw: unknown): MusicbrainzDump | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  const name = cleanText(record.name);
  if (id === undefined || !MBID.test(id) || name === undefined) {
    return null;
  }
  const releases = readReleases(record.releases);
  if (releases == null) {
    return null;
  }
  const artist: MusicbrainzArtist = { id: id.toLowerCase(), name };
  const kind = cleanText(record.type);
  if (kind !== undefined) {
    artist.type = kind;
  }
  const country = cleanText(record.country);
  if (country !== undefined) {
    artist.country = country;
  }
  const image = httpsUrl(record.image);
  if (image !== undefined) {
    artist.image = image;
  }
  return { artist, releases };
}

function readDumpArtist(raw: unknown): MusicbrainzArtist | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  const name = cleanText(record.name);
  if (id === undefined || !MBID.test(id) || name === undefined) {
    return null;
  }
  const artist: MusicbrainzArtist = { id: id.toLowerCase(), name };
  const kind = cleanText(record.type);
  if (kind !== undefined) {
    artist.type = kind;
  }
  const country = cleanText(record.country);
  if (country !== undefined) {
    artist.country = country;
  }
  const image = httpsUrl(record.image);
  if (image !== undefined) {
    artist.image = image;
  }
  return artist;
}

/** Widget helper. */
export function musicbrainzArtist(payload: unknown): MusicbrainzArtist | null {
  return readDumpArtist(asRecord(payload)?.artist);
}

/** Widget helper. Missing releases are an empty list. */
export function musicbrainzReleases(payload: unknown): MusicbrainzRelease[] {
  const releases = readReleases(asRecord(payload)?.releases);
  return releases ?? [];
}
