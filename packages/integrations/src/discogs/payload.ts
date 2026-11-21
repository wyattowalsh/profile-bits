/**
 * Discogs profile and collection payloads.
 * Widgets select the profile and releases from the normalized dump. No HTTP.
 */

export type DiscogsProfile = {
  id: string;
  name?: string;
  avatarUrl?: string;
  collectionCount?: number;
};

export type DiscogsRelease = {
  title: string;
  year?: number;
  artist?: string;
};

export type DiscogsDump = {
  profile: DiscogsProfile;
  releases: readonly DiscogsRelease[];
};

const RELEASE_CAP = 20;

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

function nonNegativeInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    return undefined;
  }
  return value;
}

function readApiProfile(raw: unknown): DiscogsProfile | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.username);
  if (id === undefined) {
    return null;
  }
  const profile: DiscogsProfile = { id };
  const name = cleanText(record.name);
  if (name !== undefined) {
    profile.name = name;
  }
  const avatar = httpsUrl(record.avatar_url);
  if (avatar !== undefined) {
    profile.avatarUrl = avatar;
  }
  const count = nonNegativeInt(record.num_collection);
  if (count !== undefined) {
    profile.collectionCount = count;
  }
  return profile;
}

function readApiRelease(raw: unknown): DiscogsRelease | null {
  const info = asRecord(asRecord(raw)?.basic_information);
  if (info == null) {
    return null;
  }
  const title = cleanText(info.title);
  if (title === undefined) {
    return null;
  }
  const release: DiscogsRelease = { title };
  const year = nonNegativeInt(info.year);
  if (year !== undefined) {
    release.year = year;
  }
  const artists = info.artists;
  const artist = Array.isArray(artists)
    ? cleanText(asRecord(artists[0])?.name)
    : undefined;
  if (artist !== undefined) {
    release.artist = artist;
  }
  return release;
}

/** Profile document. Null is an empty identity. */
export function parseDiscogsProfile(raw: unknown): DiscogsProfile | null {
  return readApiProfile(raw);
}

/**
 * Collection document.
 * Null is a failed body. An empty releases list is a profile with no rows.
 */
export function parseDiscogsCollection(raw: unknown): DiscogsRelease[] | null {
  const releases = asRecord(raw)?.releases;
  if (!Array.isArray(releases)) {
    return null;
  }
  const rows: DiscogsRelease[] = [];
  for (const item of releases) {
    if (rows.length >= RELEASE_CAP) {
      break;
    }
    const release = readApiRelease(item);
    if (release != null) {
      rows.push(release);
    }
  }
  return rows;
}

function readDumpProfile(raw: unknown): DiscogsProfile | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  if (id === undefined) {
    return null;
  }
  const profile: DiscogsProfile = { id };
  const name = cleanText(record.name);
  if (name !== undefined) {
    profile.name = name;
  }
  const avatar = httpsUrl(record.avatarUrl);
  if (avatar !== undefined) {
    profile.avatarUrl = avatar;
  }
  const count = nonNegativeInt(record.collectionCount);
  if (count !== undefined) {
    profile.collectionCount = count;
  }
  return profile;
}

function readDumpRelease(raw: unknown): DiscogsRelease | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const title = cleanText(record.title);
  if (title === undefined) {
    return null;
  }
  const release: DiscogsRelease = { title };
  const year = nonNegativeInt(record.year);
  if (year !== undefined) {
    release.year = year;
  }
  const artist = cleanText(record.artist);
  if (artist !== undefined) {
    release.artist = artist;
  }
  return release;
}

/** Widget helper. */
export function discogsProfile(payload: unknown): DiscogsProfile | null {
  return readDumpProfile(asRecord(payload)?.profile);
}

/** Widget helper. Missing releases are an empty list. */
export function discogsReleases(payload: unknown): DiscogsRelease[] {
  const releases = asRecord(payload)?.releases;
  if (!Array.isArray(releases)) {
    return [];
  }
  const rows: DiscogsRelease[] = [];
  for (const item of releases) {
    const release = readDumpRelease(item);
    if (release != null) {
      rows.push(release);
    }
  }
  return rows;
}
