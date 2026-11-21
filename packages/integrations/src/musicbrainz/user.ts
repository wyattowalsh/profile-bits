/** Yaml `id` is a MusicBrainz artist MBID, not a fetch URL. */

export const MUSICBRAINZ_ID =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function normalizeMusicbrainzId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!MUSICBRAINZ_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed.toLowerCase();
}
