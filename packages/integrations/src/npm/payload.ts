/**
 * npm downloads + registry dump. Extra keys stay on the objects.
 * Widgets select; this parser does not slice the series.
 */

export type NpmDump = {
  package: string;
  downloads: Record<string, unknown>;
  registry: Record<string, unknown>;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parseNpmDump(input: {
  packageName: string;
  downloads: unknown;
  registry: unknown;
}): NpmDump | null {
  const downloads = asDumpRecord(input.downloads);
  const registry = asDumpRecord(input.registry);
  if (downloads == null || registry == null) {
    return null;
  }
  const points = downloads.downloads;
  if (!Array.isArray(points)) {
    return null;
  }
  for (const point of points) {
    const record = asDumpRecord(point);
    if (record == null) {
      return null;
    }
    if (typeof record.day !== "string" || record.day === "") {
      return null;
    }
    if (
      typeof record.downloads !== "number" ||
      !Number.isFinite(record.downloads) ||
      record.downloads < 0
    ) {
      return null;
    }
  }
  if (typeof registry.name !== "string" || registry.name === "") {
    return null;
  }
  return {
    package: input.packageName,
    downloads,
    registry,
  };
}
