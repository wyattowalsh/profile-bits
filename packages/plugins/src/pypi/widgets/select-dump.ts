/**
 * PyPI widgets select from the cached recent + project dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 * Identity is the project name, not a top-level `user`.
 */

const RECENT_WINDOWS = [
  { key: "last_day", label: "Last day" },
  { key: "last_week", label: "Last week" },
  { key: "last_month", label: "Last month" },
] as const;

export type DownloadPeriod = {
  label: (typeof RECENT_WINDOWS)[number]["label"];
  value: number;
};

export type ProjectStat = {
  label: string;
  value: string | number;
};

export type DownloadsSelection = {
  name: string;
  periods: readonly DownloadPeriod[];
};

export type ProjectSelection = {
  name: string;
  description?: string;
  stats: readonly ProjectStat[];
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function recentData(payload: unknown): Record<string, unknown> | null {
  const dump = asDumpRecord(payload);
  return asDumpRecord(asDumpRecord(dump?.recent)?.data);
}

function infoRecord(payload: unknown): Record<string, unknown> | null {
  const dump = asDumpRecord(payload);
  return asDumpRecord(asDumpRecord(dump?.project)?.info);
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string" || value === "") {
    return null;
  }
  return value;
}

function projectName(payload: unknown): string | null {
  const infoName = nonEmpty(infoRecord(payload)?.name);
  if (infoName !== null) {
    return infoName;
  }
  const dump = asDumpRecord(payload);
  const recentName = nonEmpty(asDumpRecord(dump?.recent)?.package);
  if (recentName !== null) {
    return recentName;
  }
  return nonEmpty(dump?.package);
}

/** Day, then week, then month. Omitted counts are not invented as zero. */
function recentDownloadPeriods(data: unknown): DownloadPeriod[] {
  const record = asDumpRecord(data);
  if (record == null) {
    return [];
  }
  const periods: DownloadPeriod[] = [];
  for (const { key, label } of RECENT_WINDOWS) {
    const value = record[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      continue;
    }
    periods.push({ label, value });
  }
  return periods;
}

export function pypiDownloads(payload: unknown): DownloadsSelection | null {
  const name = projectName(payload);
  if (name == null) {
    return null;
  }
  const periods = recentDownloadPeriods(recentData(payload));
  if (periods.length === 0) {
    return null;
  }
  return { name, periods };
}

function optionalText(value: unknown): string | undefined {
  const text = nonEmpty(value);
  if (text === null) {
    return undefined;
  }
  return text;
}

export function pypiProject(payload: unknown): ProjectSelection | null {
  const info = infoRecord(payload);
  const name = nonEmpty(info?.name);
  if (info == null || name == null) {
    return null;
  }
  const stats: ProjectStat[] = [];
  const version = optionalText(info.version);
  if (version !== undefined) {
    stats.push({ label: "Version", value: version });
  }
  const python = optionalText(info.requires_python);
  if (python !== undefined) {
    stats.push({ label: "Python", value: python });
  }
  const license =
    optionalText(info.license) ?? optionalText(info.license_expression);
  if (license !== undefined) {
    stats.push({ label: "License", value: license });
  }
  if (typeof info.yanked === "boolean") {
    stats.push({ label: "Yanked", value: info.yanked ? "true" : "false" });
  }
  if (stats.length === 0) {
    stats.push({ label: "Project", value: name });
  }
  const description = optionalText(info.summary);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}
