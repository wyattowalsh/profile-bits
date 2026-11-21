/** Yaml `id` is an ORCID iD, not a fetch URL. */

const ORCID_ID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

export function normalizeOrcidId(id: string): string | undefined {
  const trimmed = id
    .trim()
    .replace(/^https?:\/\/orcid\.org\//i, "")
    .replace(/^orcid\.org\//i, "")
    .toUpperCase();
  if (!ORCID_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
