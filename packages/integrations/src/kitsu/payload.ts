/**
 * Kitsu user and library payloads.
 * Widgets select user stats and library statuses from the normalized dump. No HTTP.
 */

export type KitsuUser = {
  id: string;
  name: string;
  followersCount?: number;
  followingCount?: number;
  ratingsCount?: number;
  lifeSpentOnAnime?: number;
};

export type KitsuEntry = {
  status: string;
};

export type KitsuDump = {
  user: KitsuUser;
  entries: readonly KitsuEntry[];
};

const ENTRY_CAP = 50;
const USER_ID = /^\d{1,20}$/;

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

function nonNegativeInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    return undefined;
  }
  return value;
}

function readUser(raw: unknown): KitsuUser | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  const attributes = asRecord(record.attributes);
  const name = cleanText(attributes?.name);
  if (id === undefined || !USER_ID.test(id) || name === undefined) {
    return null;
  }
  const user: KitsuUser = { id, name };
  const followers = nonNegativeInt(attributes?.followersCount);
  if (followers !== undefined) {
    user.followersCount = followers;
  }
  const following = nonNegativeInt(attributes?.followingCount);
  if (following !== undefined) {
    user.followingCount = following;
  }
  const ratings = nonNegativeInt(attributes?.ratingsCount);
  if (ratings !== undefined) {
    user.ratingsCount = ratings;
  }
  const minutes = nonNegativeInt(attributes?.lifeSpentOnAnime);
  if (minutes !== undefined) {
    user.lifeSpentOnAnime = minutes;
  }
  return user;
}

function readEntry(raw: unknown): KitsuEntry | null {
  const attributes = asRecord(asRecord(raw)?.attributes);
  const status = cleanText(attributes?.status);
  if (status === undefined) {
    return null;
  }
  return { status };
}

/** User collection. Null is an empty identity. */
export function parseKitsuUsers(raw: unknown): KitsuUser | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data) || data.length < 1) {
    return null;
  }
  return readUser(data[0]);
}

/**
 * Library collection.
 * Null is a failed body. An empty data list is a user with no library rows.
 */
export function parseKitsuLibrary(raw: unknown): KitsuEntry[] | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data)) {
    return null;
  }
  const rows: KitsuEntry[] = [];
  for (const item of data) {
    if (rows.length >= ENTRY_CAP) {
      break;
    }
    const entry = readEntry(item);
    if (entry != null) {
      rows.push(entry);
    }
  }
  return rows;
}

function readDumpUser(raw: unknown): KitsuUser | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  const name = cleanText(record.name);
  if (id === undefined || !USER_ID.test(id) || name === undefined) {
    return null;
  }
  const user: KitsuUser = { id, name };
  const followers = nonNegativeInt(record.followersCount);
  if (followers !== undefined) {
    user.followersCount = followers;
  }
  const following = nonNegativeInt(record.followingCount);
  if (following !== undefined) {
    user.followingCount = following;
  }
  const ratings = nonNegativeInt(record.ratingsCount);
  if (ratings !== undefined) {
    user.ratingsCount = ratings;
  }
  const minutes = nonNegativeInt(record.lifeSpentOnAnime);
  if (minutes !== undefined) {
    user.lifeSpentOnAnime = minutes;
  }
  return user;
}

/** Widget helper. Does not invent a count. */
export function kitsuUser(payload: unknown): KitsuUser | null {
  return readDumpUser(asRecord(payload)?.user);
}

/** Widget helper. Missing entries are an empty list. */
export function kitsuEntries(payload: unknown): KitsuEntry[] {
  const entries = asRecord(payload)?.entries;
  if (!Array.isArray(entries)) {
    return [];
  }
  const rows: KitsuEntry[] = [];
  for (const item of entries) {
    const status = cleanText(asRecord(item)?.status);
    if (status !== undefined) {
      rows.push({ status });
    }
  }
  return rows;
}
