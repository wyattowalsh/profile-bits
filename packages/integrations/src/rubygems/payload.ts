/**
 * RubyGems gem payload. Widgets select. No HTTP.
 * The sparkline is version downloads, then total downloads, when each
 * field is present. Omitted counts are not filled with zero.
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

export type RubygemsDump = {
  name: string;
  info?: string;
  version?: string;
  license?: string;
  downloads?: number;
  versionDownloads?: number;
};

export type RubygemsStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type RubygemsSeries = {
  name: string;
  values: readonly number[];
};

export function parseRubygemsDump(
  raw: unknown,
  gem: string,
): RubygemsDump | null {
  const rec = asRecord(raw);
  const name = cleanText(rec?.name);
  if (rec == null || name == null || name !== gem) {
    return null;
  }
  const dump: RubygemsDump = { name };
  const info = cleanText(rec.info);
  if (info !== undefined) {
    dump.info = info;
  }
  const version = cleanText(rec.version);
  if (version !== undefined) {
    dump.version = version;
  }
  const license = firstText(rec.licenses);
  if (license !== undefined) {
    dump.license = license;
  }
  const downloads = presentCount(rec, "downloads");
  if (downloads !== undefined) {
    dump.downloads = downloads;
  }
  const versionDownloads = presentCount(rec, "version_downloads");
  if (versionDownloads !== undefined) {
    dump.versionDownloads = versionDownloads;
  }
  return dump;
}

export function rubygemsStat(payload: unknown): RubygemsStat | null {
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
    stats.push({ label: "Gem", value: name });
  }
  const description = cleanText(dump.info);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}

export function rubygemsSeries(payload: unknown): RubygemsSeries | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  if (dump == null || name == null) {
    return null;
  }
  const values: number[] = [];
  const versionDownloads = presentCount(dump, "versionDownloads");
  if (versionDownloads !== undefined) {
    values.push(versionDownloads);
  }
  const downloads = presentCount(dump, "downloads");
  if (downloads !== undefined) {
    values.push(downloads);
  }
  if (values.length < 1) {
    return null;
  }
  return { name, values };
}
