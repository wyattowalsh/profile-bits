/** Yaml `id` is a Discogs username, not a fetch URL. */

export const DISCOGS_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function normalizeDiscogsId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!DISCOGS_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
