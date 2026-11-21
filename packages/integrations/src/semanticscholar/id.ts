/** Yaml `id` is a Semantic Scholar author id, not a fetch URL. */

const S2_ID = /^[A-Za-z0-9]{1,64}$/;

export function normalizeSemanticscholarId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!S2_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
