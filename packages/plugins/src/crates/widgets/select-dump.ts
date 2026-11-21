/**
 * crates.io widgets select from the cached crate dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 * Identity is `crate.name`, not a top-level `user`.
 */

export const CRATES_SPARKLINE_LIMIT = 40;

export type CrateStat = {
  label: string;
  value: string | number;
};

export type DownloadsSelection = {
  name: string;
  values: readonly number[];
};

export type CrateSelection = {
  name: string;
  description?: string;
  stats: readonly CrateStat[];
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function crateRecord(payload: unknown): Record<string, unknown> | null {
  const dump = asDumpRecord(payload);
  return asDumpRecord(dump?.crate);
}

function crateName(payload: unknown): string | null {
  const name = crateRecord(payload)?.name;
  if (typeof name !== "string" || name === "") {
    return null;
  }
  return name;
}

/** Newest API versions are reversed so the sparkline ends on the latest. */
export function versionDownloads(versions: unknown): number[] {
  if (!Array.isArray(versions)) {
    return [];
  }
  const newestFirst: number[] = [];
  for (const item of versions) {
    if (newestFirst.length >= CRATES_SPARKLINE_LIMIT) {
      break;
    }
    const record = asDumpRecord(item);
    if (record == null) {
      continue;
    }
    const downloads = record.downloads;
    if (typeof downloads !== "number" || !Number.isFinite(downloads)) {
      continue;
    }
    newestFirst.push(downloads);
  }
  return newestFirst.reverse();
}

export function cratesDownloads(payload: unknown): DownloadsSelection | null {
  const name = crateName(payload);
  if (name == null) {
    return null;
  }
  const dump = asDumpRecord(payload);
  const values = versionDownloads(dump?.versions);
  if (values.length === 0) {
    return null;
  }
  return { name, values };
}

function optionalText(value: unknown): string | undefined {
  if (typeof value !== "string" || value === "") {
    return undefined;
  }
  return value;
}

function optionalCount(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  return value;
}

export function cratesCrate(payload: unknown): CrateSelection | null {
  const crate = crateRecord(payload);
  const name = crateName(payload);
  if (crate == null || name == null) {
    return null;
  }
  const stats: CrateStat[] = [];
  const downloads = optionalCount(crate.downloads);
  if (downloads !== undefined) {
    stats.push({ label: "Downloads", value: downloads });
  }
  const recent = optionalCount(crate.recent_downloads);
  if (recent !== undefined) {
    stats.push({ label: "Recent", value: recent });
  }
  const version =
    optionalText(crate.newest_version) ??
    optionalText(crate.max_stable_version);
  if (version !== undefined) {
    stats.push({ label: "Version", value: version });
  }
  if (stats.length === 0) {
    stats.push({ label: "Crate", value: name });
  }
  const description = optionalText(crate.description);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}
