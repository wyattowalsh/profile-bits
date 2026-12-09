/**
 * Exercism profile payload.
 * Widgets select completion and tracks from the normalized dump. No HTTP.
 */

export type ExercismProfile = {
  handle: string;
  completed?: number;
  total?: number;
};

export type ExercismTrack = {
  title: string;
  completed?: number;
  total?: number;
};

export type ExercismDump = {
  profile: ExercismProfile;
  tracks: readonly ExercismTrack[];
};

const TRACK_CAP = 20;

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

function readTrack(raw: unknown): ExercismTrack | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const title = cleanText(record.title) ?? cleanText(record.slug);
  if (title === undefined) {
    return null;
  }
  const track: ExercismTrack = { title };
  const completed = nonNegativeInt(
    record.num_completed_exercises ?? record.completed,
  );
  if (completed !== undefined) {
    track.completed = completed;
  }
  const total = nonNegativeInt(record.num_exercises ?? record.total);
  if (total !== undefined) {
    track.total = total;
  }
  return track;
}

function readTracks(raw: unknown): ExercismTrack[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const rows: ExercismTrack[] = [];
  for (const item of raw) {
    if (rows.length >= TRACK_CAP) {
      break;
    }
    const track = readTrack(item);
    if (track != null) {
      rows.push(track);
    }
  }
  return rows;
}

function readApiProfile(
  record: Record<string, unknown>,
): ExercismProfile | null {
  const handle = cleanText(record.handle);
  if (handle === undefined) {
    return null;
  }
  const profile: ExercismProfile = { handle };
  const completed = nonNegativeInt(record.completed_solutions);
  if (completed !== undefined) {
    profile.completed = completed;
  }
  const total = nonNegativeInt(record.total_solutions);
  if (total !== undefined) {
    profile.total = total;
  }
  return profile;
}

/** Profile document. Null is an empty identity. Missing tracks are an empty list. */
export function parseExercismProfile(raw: unknown): ExercismDump | null {
  const root = asRecord(raw);
  if (root == null) {
    return null;
  }
  const profileRecord = asRecord(root.profile) ?? root;
  const profile = readApiProfile(profileRecord);
  if (profile == null) {
    return null;
  }
  const tracks = readTracks(root.tracks ?? profileRecord.tracks);
  return { profile, tracks };
}

function readDumpProfile(raw: unknown): ExercismProfile | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const handle = cleanText(record.handle);
  if (handle === undefined) {
    return null;
  }
  const profile: ExercismProfile = { handle };
  const completed = nonNegativeInt(record.completed);
  if (completed !== undefined) {
    profile.completed = completed;
  }
  const total = nonNegativeInt(record.total);
  if (total !== undefined) {
    profile.total = total;
  }
  return profile;
}

/** Widget helper. Does not invent a completion count. */
export function exercismProfile(payload: unknown): ExercismProfile | null {
  return readDumpProfile(asRecord(payload)?.profile);
}

/** Widget helper. Missing tracks are an empty list. */
export function exercismTracks(payload: unknown): ExercismTrack[] {
  return readTracks(asRecord(payload)?.tracks);
}
