/**
 * pypistats recent object plus the PyPI JSON document, passed through.
 * Extra keys stay. Widgets select. This parser does not slice the series.
 */

export type PypiDump = {
  package: string;
  recent: Record<string, unknown>;
  project: Record<string, unknown>;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parsePypiDump(input: {
  packageName: string;
  recent: unknown;
  project: unknown;
}): PypiDump | null {
  const recent = asDumpRecord(input.recent);
  const project = asDumpRecord(input.project);
  if (recent == null || project == null) {
    return null;
  }
  if (input.packageName.trim() === "") {
    return null;
  }
  if (asDumpRecord(recent.data) == null) {
    return null;
  }
  const info = asDumpRecord(project.info);
  const name = info?.name;
  if (typeof name !== "string" || name === "") {
    return null;
  }
  return {
    package: input.packageName,
    recent,
    project,
  };
}
