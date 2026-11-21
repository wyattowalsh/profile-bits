/** Yaml `id` is a ScoreSaber player id, not a fetch URL. */

export const SCORESABER_ID = /^\d{1,20}$/;

export function normalizeScoresaberId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!SCORESABER_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
