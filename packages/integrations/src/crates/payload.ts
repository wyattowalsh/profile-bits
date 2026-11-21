/**
 * crates.io crate object, passed through. Extra keys stay.
 * Widgets select. This parser does not slice version downloads.
 */

export type CratesDump = Record<string, unknown>;

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parseCratesDump(data: unknown): CratesDump | null {
  const record = asDumpRecord(data);
  const crate = asDumpRecord(record?.crate);
  const name = crate?.name;
  if (typeof name !== "string" || name === "") {
    return null;
  }
  return record;
}
