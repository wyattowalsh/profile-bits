/**
 * Speedrun.com user lookup and personal-best payloads.
 * Widgets select the user and personal bests from the normalized dump. No HTTP.
 */

export type SpeedrunUser = {
  id: string;
  name: string;
  role?: string;
};

export type SpeedrunPb = {
  game: string;
  category?: string;
  place?: number;
  timeSeconds?: number;
};

export type SpeedrunDump = {
  user: SpeedrunUser;
  pbs: readonly SpeedrunPb[];
};

const PB_CAP = 20;
const API_ID = /^[A-Za-z0-9]{1,24}$/;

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

function finiteNumber(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  return value;
}

function nonNegativeInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    return undefined;
  }
  return value;
}

function readApiUser(raw: unknown): SpeedrunUser | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data) || data.length < 1) {
    return null;
  }
  const first = asRecord(data[0]);
  if (first == null) {
    return null;
  }
  const id = cleanText(first.id);
  const name = cleanText(asRecord(first.names)?.international);
  if (id === undefined || !API_ID.test(id) || name === undefined) {
    return null;
  }
  const user: SpeedrunUser = { id, name };
  const role = cleanText(first.role);
  if (role !== undefined) {
    user.role = role;
  }
  return user;
}

function readApiPb(raw: unknown): SpeedrunPb | null {
  const row = asRecord(raw);
  if (row == null) {
    return null;
  }
  const game = cleanText(
    asRecord(asRecord(asRecord(row.game)?.data)?.names)?.international,
  );
  if (game === undefined) {
    return null;
  }
  const pb: SpeedrunPb = { game };
  const category = cleanText(asRecord(asRecord(row.category)?.data)?.name);
  if (category !== undefined) {
    pb.category = category;
  }
  const place = nonNegativeInt(row.place);
  if (place !== undefined) {
    pb.place = place;
  }
  const time = finiteNumber(asRecord(asRecord(row.run)?.times)?.primary_t);
  if (time !== undefined && time >= 0) {
    pb.timeSeconds = time;
  }
  return pb;
}

/** Lookup document. Null is an empty identity. */
export function parseSpeedrunLookup(raw: unknown): SpeedrunUser | null {
  return readApiUser(raw);
}

/**
 * Personal-bests document.
 * Null is a failed body. An empty data list is a user with no personal bests.
 */
export function parseSpeedrunPbs(raw: unknown): SpeedrunPb[] | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data)) {
    return null;
  }
  const rows: SpeedrunPb[] = [];
  for (const item of data) {
    if (rows.length >= PB_CAP) {
      break;
    }
    const pb = readApiPb(item);
    if (pb != null) {
      rows.push(pb);
    }
  }
  return rows;
}

function readDumpUser(raw: unknown): SpeedrunUser | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const id = cleanText(record.id);
  const name = cleanText(record.name);
  if (id === undefined || !API_ID.test(id) || name === undefined) {
    return null;
  }
  const user: SpeedrunUser = { id, name };
  const role = cleanText(record.role);
  if (role !== undefined) {
    user.role = role;
  }
  return user;
}

function readDumpPb(raw: unknown): SpeedrunPb | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const game = cleanText(record.game);
  if (game === undefined) {
    return null;
  }
  const pb: SpeedrunPb = { game };
  const category = cleanText(record.category);
  if (category !== undefined) {
    pb.category = category;
  }
  const place = nonNegativeInt(record.place);
  if (place !== undefined) {
    pb.place = place;
  }
  const time = finiteNumber(record.timeSeconds);
  if (time !== undefined && time >= 0) {
    pb.timeSeconds = time;
  }
  return pb;
}

/** Widget helper. */
export function speedrunUser(payload: unknown): SpeedrunUser | null {
  return readDumpUser(asRecord(payload)?.user);
}

/** Widget helper. Missing personal bests are an empty list, not a failure. */
export function speedrunPbs(payload: unknown): SpeedrunPb[] {
  const pbs = asRecord(payload)?.pbs;
  if (!Array.isArray(pbs)) {
    return [];
  }
  const rows: SpeedrunPb[] = [];
  for (const item of pbs) {
    const pb = readDumpPb(item);
    if (pb != null) {
      rows.push(pb);
    }
  }
  return rows;
}
