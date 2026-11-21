/**
 * Codewars user object, passed through. Extra keys stay.
 * Widgets select. This parser does not slice honor or ranks.
 */

export type CodewarsDump = Record<string, unknown>;

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parseCodewarsDump(data: unknown): CodewarsDump | null {
  const record = asDumpRecord(data);
  if (record == null || typeof record.username !== "string") {
    return null;
  }
  if (record.username === "") {
    return null;
  }
  return record;
}
