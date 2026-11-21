/** Yaml `id` is an OSF user id, not a fetch URL. */

const OSF_ID = /^[a-z0-9]{5,32}$/;

export function normalizeOsfId(id: string): string | undefined {
  const trimmed = id.trim().toLowerCase();
  if (!OSF_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
