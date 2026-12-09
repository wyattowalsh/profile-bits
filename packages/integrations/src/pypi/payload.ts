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
  const recent = parsePypiRecent(input.recent);
  const project = parsePypiProject(input.project);
  if (recent == null || project == null) {
    return null;
  }
  if (input.packageName.trim() === "") {
    return null;
  }
  return {
    package: input.packageName,
    recent,
    project,
  };
}

export function parsePypiRecent(value: unknown): PypiDump["recent"] | null {
  const recent = asDumpRecord(value);
  return asDumpRecord(recent?.data) !== null ? recent : null;
}

export function parsePypiProject(value: unknown): PypiDump["project"] | null {
  const project = asDumpRecord(value);
  const name = asDumpRecord(project?.info)?.name;
  return typeof name === "string" && name !== "" ? project : null;
}
