/** Yaml `id` is a DBLP person id or pid, not a fetch URL. */

export function normalizeDblpId(id: string): string | undefined {
  const trimmed = id.trim();
  if (trimmed.length < 1 || trimmed.length > 240) {
    return undefined;
  }
  if (
    trimmed.includes("://") ||
    trimmed.includes("..") ||
    trimmed.startsWith("/") ||
    trimmed.includes("?") ||
    /\s/.test(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}
