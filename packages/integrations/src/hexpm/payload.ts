/**
 * Hex package payload. Widgets select. No HTTP.
 * Release download counts are newest-first and reversed. When no release
 * carries downloads, day, week, recent, and all are used if present.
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

export type HexpmDump = {
  name: string;
  description?: string;
  version?: string;
  license?: string;
  downloads?: number;
  series: readonly number[];
};

export type HexpmStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type HexpmSeries = {
  name: string;
  values: readonly number[];
};

const SERIES_LIMIT = 40;
const SUMMARY_KEYS = ["day", "week", "recent", "all"] as const;

function releaseSeries(releases: unknown): number[] | null {
  if (!Array.isArray(releases)) {
    return null;
  }
  const newestFirst: number[] = [];
  let saw = false;
  for (const item of releases) {
    if (newestFirst.length >= SERIES_LIMIT) {
      break;
    }
    const rec = asRecord(item);
    if (rec == null || !Object.hasOwn(rec, "downloads")) {
      continue;
    }
    saw = true;
    const value = count(rec.downloads);
    if (value !== undefined) {
      newestFirst.push(value);
    }
  }
  if (!saw) {
    return null;
  }
  return newestFirst.reverse();
}

function summarySeries(downloads: unknown): number[] {
  const rec = asRecord(downloads);
  if (rec == null) {
    return [];
  }
  const series: number[] = [];
  for (const key of SUMMARY_KEYS) {
    const value = presentCount(rec, key);
    if (value !== undefined) {
      series.push(value);
    }
  }
  return series;
}

export function parseHexpmDump(
  raw: unknown,
  packageName: string,
): HexpmDump | null {
  const rec = asRecord(raw);
  const name = cleanText(rec?.name);
  if (rec == null || name == null || name !== packageName) {
    return null;
  }
  const meta = asRecord(rec.meta);
  const dump: HexpmDump = {
    name,
    series: releaseSeries(rec.releases) ?? summarySeries(rec.downloads),
  };
  const description = cleanText(meta?.description);
  if (description !== undefined) {
    dump.description = description;
  }
  const version =
    cleanText(rec.latest_stable_version) ?? cleanText(rec.latest_version);
  if (version !== undefined) {
    dump.version = version;
  }
  const license = firstText(meta?.licenses);
  if (license !== undefined) {
    dump.license = license;
  }
  const downloads = asRecord(rec.downloads);
  const all = downloads == null ? undefined : presentCount(downloads, "all");
  if (all !== undefined) {
    dump.downloads = all;
  }
  return dump;
}

export function hexpmStat(payload: unknown): HexpmStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushText(stats, "Version", cleanText(dump.version));
  pushCount(stats, "Downloads", presentCount(dump, "downloads"));
  pushText(stats, "License", cleanText(dump.license));
  if (stats.length < 1) {
    stats.push({ label: "Package", value: name });
  }
  const description = cleanText(dump.description);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}

export function hexpmSeries(payload: unknown): HexpmSeries | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  const series = dump?.series;
  if (dump == null || name == null || !Array.isArray(series)) {
    return null;
  }
  const values: number[] = [];
  for (const item of series) {
    const value = count(item);
    if (value !== undefined) {
      values.push(value);
    }
  }
  if (values.length < 1) {
    return null;
  }
  return { name, values };
}
