/**
 * Packagist p2 metadata. Widgets select. No HTTP.
 * Version objects are newest-first. Download counts are reversed so the
 * sparkline ends on the newest version. Missing counts stay omitted.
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

export type PackagistDump = {
  name: string;
  description?: string;
  version?: string;
  type?: string;
  license?: string;
  downloads: readonly number[];
};

export type PackagistStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type PackagistSeries = {
  name: string;
  values: readonly number[];
};

const SERIES_LIMIT = 40;

export function parsePackagistDump(
  raw: unknown,
  packageName: string,
): PackagistDump | null {
  const packages = asRecord(asRecord(raw)?.packages);
  const versions = packages?.[packageName];
  if (!Array.isArray(versions) || versions.length < 1) {
    return null;
  }
  let chosen: Record<string, unknown> | null = null;
  const newestFirst: number[] = [];
  for (const item of versions) {
    const rec = asRecord(item);
    if (rec == null) {
      continue;
    }
    const itemName = cleanText(rec.name);
    const owned =
      itemName === undefined || itemName === packageName;
    if (!owned) {
      continue;
    }
    if (chosen == null) {
      chosen = rec;
    }
    if (newestFirst.length >= SERIES_LIMIT) {
      continue;
    }
    const downloads = presentCount(rec, "downloads");
    if (downloads !== undefined) {
      newestFirst.push(downloads);
    }
  }
  if (chosen == null) {
    return null;
  }
  const dump: PackagistDump = {
    name: packageName,
    downloads: newestFirst.reverse(),
  };
  const description = cleanText(chosen.description);
  if (description !== undefined) {
    dump.description = description;
  }
  const version = cleanText(chosen.version);
  if (version !== undefined) {
    dump.version = version;
  }
  const type = cleanText(chosen.type);
  if (type !== undefined) {
    dump.type = type;
  }
  const license = firstText(chosen.license);
  if (license !== undefined) {
    dump.license = license;
  }
  return dump;
}

export function packagistStat(payload: unknown): PackagistStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushText(stats, "Version", cleanText(dump.version));
  pushText(stats, "Type", cleanText(dump.type));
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

export function packagistSeries(payload: unknown): PackagistSeries | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  const downloads = dump?.downloads;
  if (dump == null || name == null || !Array.isArray(downloads)) {
    return null;
  }
  const values: number[] = [];
  for (const item of downloads) {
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
