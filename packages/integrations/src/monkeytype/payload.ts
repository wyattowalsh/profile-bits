/**
 * Monkeytype profile payload.
 * Widgets select profile stats and personal-best wpm from the normalized dump. No HTTP.
 */

export type MonkeytypeProfile = {
  name: string;
  completedTests?: number;
  xp?: number;
  streak?: number;
};

export type MonkeytypePb = {
  wpm: number;
  acc?: number;
  timestamp?: number;
};

export type MonkeytypeDump = {
  profile: MonkeytypeProfile;
  pbs: readonly MonkeytypePb[];
};

const PB_CAP = 24;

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

function readPb(raw: unknown): MonkeytypePb | null {
  const record = asRecord(raw);
  const wpm = finiteNumber(record?.wpm);
  if (wpm === undefined || wpm < 0) {
    return null;
  }
  const pb: MonkeytypePb = { wpm };
  const acc = finiteNumber(record?.acc);
  if (acc !== undefined) {
    pb.acc = acc;
  }
  const timestamp = finiteNumber(record?.timestamp);
  if (timestamp !== undefined) {
    pb.timestamp = timestamp;
  }
  return pb;
}

function collectPbs(bests: Record<string, unknown> | null): MonkeytypePb[] {
  if (bests == null) {
    return [];
  }
  const rows: MonkeytypePb[] = [];
  for (const bucket of [bests.time, bests.words]) {
    const group = asRecord(bucket);
    if (group == null) {
      continue;
    }
    for (const value of Object.values(group)) {
      if (!Array.isArray(value)) {
        continue;
      }
      for (const item of value) {
        const pb = readPb(item);
        if (pb == null) {
          continue;
        }
        rows.push(pb);
        if (rows.length >= PB_CAP) {
          return rows;
        }
      }
    }
  }
  return rows;
}

function readProfile(
  record: Record<string, unknown>,
): MonkeytypeProfile | null {
  const name = cleanText(record.name);
  if (name === undefined) {
    return null;
  }
  const profile: MonkeytypeProfile = { name };
  const completed = nonNegativeInt(
    asRecord(record.typingStats)?.completedTests,
  );
  if (completed !== undefined) {
    profile.completedTests = completed;
  }
  const xp = nonNegativeInt(record.xp);
  if (xp !== undefined) {
    profile.xp = xp;
  }
  const streak = nonNegativeInt(record.streak);
  if (streak !== undefined) {
    profile.streak = streak;
  }
  return profile;
}

/** Profile document. Null is an empty identity. Missing personal bests are an empty list. */
export function parseMonkeytypeProfile(raw: unknown): MonkeytypeDump | null {
  const root = asRecord(raw);
  if (root == null) {
    return null;
  }
  const data = asRecord(root.data) ?? root;
  const profile = readProfile(data);
  if (profile == null) {
    return null;
  }
  return { profile, pbs: collectPbs(asRecord(data.personalBests)) };
}

function readDumpProfile(raw: unknown): MonkeytypeProfile | null {
  const record = asRecord(raw);
  if (record == null) {
    return null;
  }
  const name = cleanText(record.name);
  if (name === undefined) {
    return null;
  }
  const profile: MonkeytypeProfile = { name };
  const completed = nonNegativeInt(record.completedTests);
  if (completed !== undefined) {
    profile.completedTests = completed;
  }
  const xp = nonNegativeInt(record.xp);
  if (xp !== undefined) {
    profile.xp = xp;
  }
  const streak = nonNegativeInt(record.streak);
  if (streak !== undefined) {
    profile.streak = streak;
  }
  return profile;
}

/** Widget helper. */
export function monkeytypeProfile(payload: unknown): MonkeytypeProfile | null {
  return readDumpProfile(asRecord(payload)?.profile);
}

/** Widget helper. Missing personal bests are an empty list. */
export function monkeytypePbs(payload: unknown): MonkeytypePb[] {
  const pbs = asRecord(payload)?.pbs;
  if (!Array.isArray(pbs)) {
    return [];
  }
  const rows: MonkeytypePb[] = [];
  for (const item of pbs) {
    const pb = readPb(item);
    if (pb != null) {
      rows.push(pb);
    }
  }
  return rows;
}
