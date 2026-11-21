/**
 * Modrinth project payload. Widgets select. No HTTP.
 * Version entries may be ids or objects. Download counts render only
 * when the object includes them. The list stops at eight.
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

export type ModrinthVersion = { title: string; meta?: string };

export type ModrinthDump = {
  title: string;
  description?: string;
  downloads?: number;
  followers?: number;
  projectType?: string;
  versions: readonly ModrinthVersion[];
};

export type ModrinthStat = {
  name: string;
  description?: string;
  stats: readonly StatRow[];
};

export type ModrinthVersions = {
  heading: string;
  items: readonly ModrinthVersion[];
};

const VERSION_LIMIT = 8;

function versionItem(item: unknown): ModrinthVersion | null {
  const titleText = cleanText(item);
  if (titleText !== undefined) {
    return { title: titleText };
  }
  const rec = asRecord(item);
  if (rec == null) {
    return null;
  }
  const title =
    cleanText(rec.version_number) ?? cleanText(rec.name) ?? cleanText(rec.id);
  if (title === undefined) {
    return null;
  }
  const row: ModrinthVersion = { title };
  const downloads = presentCount(rec, "downloads");
  if (downloads !== undefined) {
    row.meta = String(downloads);
  }
  return row;
}

function versionsOf(raw: unknown): ModrinthVersion[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: ModrinthVersion[] = [];
  for (const item of raw) {
    if (items.length >= VERSION_LIMIT) {
      break;
    }
    const row = versionItem(item);
    if (row != null) {
      items.push(row);
    }
  }
  return items;
}

export function parseModrinthDump(
  raw: unknown,
  identity: string,
): ModrinthDump | null {
  const rec = asRecord(raw);
  if (rec == null) {
    return null;
  }
  const slug = cleanText(rec.slug);
  const projectId = cleanText(rec.id);
  const identified = slug === identity || projectId === identity;
  if (!identified) {
    return null;
  }
  const title = cleanText(rec.title) ?? slug ?? projectId;
  if (title == null) {
    return null;
  }
  const dump: ModrinthDump = { title, versions: versionsOf(rec.versions) };
  const description = cleanText(rec.description);
  if (description !== undefined) {
    dump.description = description;
  }
  const downloads = presentCount(rec, "downloads");
  if (downloads !== undefined) {
    dump.downloads = downloads;
  }
  const followers = presentCount(rec, "followers");
  if (followers !== undefined) {
    dump.followers = followers;
  }
  const projectType = cleanText(rec.project_type);
  if (projectType !== undefined) {
    dump.projectType = projectType;
  }
  return dump;
}

export function modrinthStat(payload: unknown): ModrinthStat | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.title);
  if (dump == null || name == null) {
    return null;
  }
  const stats: StatRow[] = [];
  pushCount(stats, "Downloads", presentCount(dump, "downloads"));
  pushCount(stats, "Followers", presentCount(dump, "followers"));
  pushText(stats, "Type", cleanText(dump.projectType));
  if (stats.length < 1) {
    stats.push({ label: "Project", value: name });
  }
  const description = cleanText(dump.description);
  if (description === undefined) {
    return { name, stats };
  }
  return { name, description, stats };
}

export function modrinthVersions(payload: unknown): ModrinthVersions | null {
  const dump = asRecord(payload);
  const heading = cleanText(dump?.title);
  const versions = dump?.versions;
  if (dump == null || heading == null || !Array.isArray(versions)) {
    return null;
  }
  const items: ModrinthVersion[] = [];
  for (const item of versions) {
    const rec = asRecord(item);
    const title = cleanText(rec?.title);
    if (rec == null || title == null) {
      continue;
    }
    const row: ModrinthVersion = { title };
    const meta = cleanText(rec.meta);
    if (meta !== undefined) {
      row.meta = meta;
    }
    items.push(row);
  }
  if (items.length < 1) {
    return null;
  }
  return { heading, items };
}
