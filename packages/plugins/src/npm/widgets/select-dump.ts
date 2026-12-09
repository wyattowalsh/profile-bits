/**
 * npm widgets select from the cached downloads + registry dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 */

export type NpmPackageFacts = {
  name?: string;
  version?: string;
  license?: string;
  description?: string;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function npmDownloadPoints(payload: unknown): number[] {
  const dump = asDumpRecord(payload);
  const downloads = asDumpRecord(dump?.downloads);
  const list = downloads?.downloads;
  if (!Array.isArray(list)) {
    return [];
  }
  const points: number[] = [];
  for (const item of list) {
    const record = asDumpRecord(item);
    if (record == null) {
      continue;
    }
    const value = record.downloads;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      continue;
    }
    points.push(value);
  }
  return points;
}

function licenseOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  const record = asDumpRecord(value);
  const type = record?.type;
  if (typeof type === "string" && type.trim() !== "") {
    return type.trim();
  }
  return undefined;
}

export function npmPackageFacts(payload: unknown): NpmPackageFacts | null {
  const dump = asDumpRecord(payload);
  const registry = asDumpRecord(dump?.registry);
  if (registry == null) {
    return null;
  }
  const name =
    typeof registry.name === "string" && registry.name !== ""
      ? registry.name
      : undefined;
  const tags = asDumpRecord(registry["dist-tags"]);
  const latest = tags?.latest ?? registry.version;
  const version =
    typeof latest === "string" && latest !== "" ? latest : undefined;
  if (name === undefined && version === undefined) {
    return null;
  }
  const facts: NpmPackageFacts = {};
  if (name !== undefined) {
    facts.name = name;
  }
  if (version !== undefined) {
    facts.version = version;
  }
  const license = licenseOf(registry.license);
  if (license !== undefined) {
    facts.license = license;
  }
  if (
    typeof registry.description === "string" &&
    registry.description.trim() !== ""
  ) {
    facts.description = registry.description.trim();
  }
  return facts;
}
