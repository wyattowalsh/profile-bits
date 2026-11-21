/**
 * cranlogs total payload. Widgets select. No HTTP.
 * The endpoint returns one row. Each present downloads count is kept,
 * including zero. A missing count is omitted.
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

export type CranDump = {
  package: string;
  downloads?: number;
  series: readonly number[];
};

export type CranStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type CranSeries = {
  name: string;
  values: readonly number[];
};

export function parseCranDump(
  raw: unknown,
  packageName: string,
): CranDump | null {
  if (!Array.isArray(raw) || raw.length < 1) {
    return null;
  }
  let matched: Record<string, unknown> | null = null;
  const series: number[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    if (rec == null || cleanText(rec.package) !== packageName) {
      continue;
    }
    if (matched == null) {
      matched = rec;
    }
    const downloads = presentCount(rec, "downloads");
    if (downloads !== undefined) {
      series.push(downloads);
    }
  }
  if (matched == null) {
    return null;
  }
  const dump: CranDump = { package: packageName, series };
  const downloads = presentCount(matched, "downloads");
  if (downloads !== undefined) {
    dump.downloads = downloads;
  }
  return dump;
}

export function cranStat(payload: unknown): CranStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.package);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushCount(stats, "Downloads", presentCount(dump, "downloads"));
  if (stats.length < 1) {
    stats.push({ label: "Package", value: name });
  }
  return { name, stats };
}

export function cranSeries(payload: unknown): CranSeries | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.package);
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
