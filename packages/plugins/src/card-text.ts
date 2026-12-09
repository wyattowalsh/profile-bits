const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Normalize one card label without splitting a visible character. */
export function boundedCardText(value: string, limit: number): string {
  const normalized = value.replace(/\s+/gu, " ").trim();
  let count = 0;
  let cutoff = 0;
  for (const { index } of characters.segment(normalized)) {
    if (count === limit) {
      return `${normalized.slice(0, cutoff).trimEnd()}…`;
    }
    cutoff = index;
    count++;
  }
  return normalized;
}
