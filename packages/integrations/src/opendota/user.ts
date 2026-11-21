/** Yaml `id` is a Steam32 account id, not a fetch URL. */

export const OPENDOTA_ID = /^\d{1,12}$/;

export function normalizeOpendotaId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!OPENDOTA_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
