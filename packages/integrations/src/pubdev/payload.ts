/**
 * pub.dev package document plus the same-host score document.
 * Widgets select. No HTTP. The ring percent is grantedPoints / maxPoints.
 * A missing score object omits the percent. Zero granted points stay zero.
 */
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

function count(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function presentCount(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  if (!Object.hasOwn(record, key)) {
    return undefined;
  }
  return count(record[key]);
}

function firstText(value: unknown): string | undefined {
  const direct = cleanText(value);
  if (direct !== undefined) {
    return direct;
  }
  if (!Array.isArray(value)) {
    return undefined;
  }
  for (const item of value) {
    const text = cleanText(item);
    if (text !== undefined) {
      return text;
    }
  }
  return undefined;
}

type StatRow = { label: string; value: string | number };

function pushText(
  stats: StatRow[],
  label: string,
  value: string | undefined,
): void {
  if (value !== undefined) {
    stats.push({ label, value });
  }
}

function pushCount(
  stats: StatRow[],
  label: string,
  value: number | undefined,
): void {
  if (value !== undefined) {
    stats.push({ label, value });
  }
}

export type PubdevDump = {
  name: string;
  version?: string;
  description?: string;
  score?: number;
};

export type PubdevStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type PubdevScore = {
  name: string;
  score: number;
};

function scorePercent(raw: unknown): number | undefined {
  const rec = asRecord(raw);
  if (rec == null) {
    return undefined;
  }
  const granted = presentCount(rec, "grantedPoints");
  const max = presentCount(rec, "maxPoints");
  if (granted === undefined || max === undefined || max <= 0) {
    return undefined;
  }
  const percent = (granted / max) * 100;
  if (!Number.isFinite(percent)) {
    return undefined;
  }
  return percent;
}

export function parsePubdevDump(input: {
  name: string;
  detail: unknown;
  score: unknown;
}): PubdevDump | null {
  const rec = asRecord(input.detail);
  const name = cleanText(rec?.name);
  if (rec == null || name == null || name !== input.name) {
    return null;
  }
  if (asRecord(input.score) == null) {
    return null;
  }
  const latest = asRecord(rec.latest);
  const pubspec = asRecord(latest?.pubspec);
  const dump: PubdevDump = { name };
  const version = cleanText(latest?.version);
  if (version !== undefined) {
    dump.version = version;
  }
  const description = cleanText(pubspec?.description);
  if (description !== undefined) {
    dump.description = description;
  }
  const score = scorePercent(input.score);
  if (score !== undefined) {
    dump.score = score;
  }
  return dump;
}

export function pubdevStat(payload: unknown): PubdevStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushText(stats, "Version", cleanText(dump.version));
  if (stats.length < 1) {
    stats.push({ label: "Package", value: name });
  }
  const description = cleanText(dump.description);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}

export function pubdevScore(payload: unknown): PubdevScore | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  const score = dump == null ? undefined : presentCount(dump, "score");
  if (dump == null || name == null || score === undefined) {
    return null;
  }
  return { name, score };
}
