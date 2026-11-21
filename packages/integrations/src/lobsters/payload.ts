/**
 * Lobsters user object, passed through. Extra keys stay.
 * Widgets select karma and stories. This parser does not slice them.
 */

export type LobstersDump = Record<string, unknown>;

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function parseLobstersDump(data: unknown): LobstersDump | null {
  const record = asDumpRecord(data);
  if (record == null || typeof record.username !== "string") {
    return null;
  }
  if (record.username === "") {
    return null;
  }
  return record;
}
