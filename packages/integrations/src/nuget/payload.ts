/**
 * NuGet search query payload. Widgets select. No HTTP.
 * Version download counts stay in API order. The last point is the last
 * version that published a count. Missing counts are skipped.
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

export type NugetDump = {
  id: string;
  version?: string;
  description?: string;
  totalDownloads?: number;
  authors?: string;
  series: readonly number[];
};

export type NugetStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type NugetSeries = {
  name: string;
  values: readonly number[];
};

const SERIES_LIMIT = 40;

function authorsOf(value: unknown): string | undefined {
  const text = cleanText(value);
  if (text !== undefined) {
    return text;
  }
  if (!Array.isArray(value)) {
    return undefined;
  }
  const names: string[] = [];
  for (const item of value) {
    const name = cleanText(item);
    if (name !== undefined) {
      names.push(name);
    }
  }
  if (names.length < 1) {
    return undefined;
  }
  return names.join(", ");
}

function versionSeries(versions: unknown): number[] {
  if (!Array.isArray(versions)) {
    return [];
  }
  const values: number[] = [];
  for (const item of versions) {
    const rec = asRecord(item);
    if (rec == null) {
      continue;
    }
    const downloads = presentCount(rec, "downloads");
    if (downloads !== undefined) {
      values.push(downloads);
    }
  }
  if (values.length <= SERIES_LIMIT) {
    return values;
  }
  return values.slice(-SERIES_LIMIT);
}

export function parseNugetDump(
  raw: unknown,
  packageName: string,
): NugetDump | null {
  const data = asRecord(raw)?.data;
  if (!Array.isArray(data)) {
    return null;
  }
  const wanted = packageName.toLowerCase();
  let chosen: Record<string, unknown> | null = null;
  for (const item of data) {
    const rec = asRecord(item);
    const id = cleanText(rec?.id);
    if (rec == null || id == null || id.toLowerCase() !== wanted) {
      continue;
    }
    chosen = rec;
    break;
  }
  if (chosen == null) {
    return null;
  }
  const id = cleanText(chosen.id);
  if (id == null) {
    return null;
  }
  const dump: NugetDump = { id, series: versionSeries(chosen.versions) };
  const version = cleanText(chosen.version);
  if (version !== undefined) {
    dump.version = version;
  }
  const description = cleanText(chosen.description);
  if (description !== undefined) {
    dump.description = description;
  }
  const total = presentCount(chosen, "totalDownloads");
  if (total !== undefined) {
    dump.totalDownloads = total;
  }
  const authors = authorsOf(chosen.authors);
  if (authors !== undefined) {
    dump.authors = authors;
  }
  return dump;
}

export function nugetStat(payload: unknown): NugetStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.id);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushText(stats, "Version", cleanText(dump.version));
  pushCount(stats, "Downloads", presentCount(dump, "totalDownloads"));
  pushText(stats, "Authors", cleanText(dump.authors));
  if (stats.length < 1) {
    stats.push({ label: "Package", value: name });
  }
  const description = cleanText(dump.description);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}

export function nugetSeries(payload: unknown): NugetSeries | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.id);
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
