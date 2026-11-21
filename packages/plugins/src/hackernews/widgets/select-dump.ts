/**
 * Hacker News widgets read the cached dump. No HTTP.
 */

export const STORY_LIMIT = 5;

export type HackernewsKarma = {
  id: string;
  karma: number;
};

export type HackernewsStoryRow = {
  title: string;
  score?: number;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function hackernewsKarma(payload: unknown): HackernewsKarma | null {
  const user = asDumpRecord(asDumpRecord(payload)?.user);
  if (user == null) {
    return null;
  }
  const id = user.id;
  const karma = user.karma;
  if (typeof id !== "string" || id.trim() === "") {
    return null;
  }
  if (typeof karma !== "number" || !Number.isFinite(karma)) {
    return null;
  }
  return { id, karma };
}

export function hackernewsStories(payload: unknown): HackernewsStoryRow[] {
  const stories = asDumpRecord(payload)?.stories;
  if (!Array.isArray(stories)) {
    return [];
  }
  const rows: HackernewsStoryRow[] = [];
  for (const item of stories) {
    if (rows.length >= STORY_LIMIT) {
      break;
    }
    const record = asDumpRecord(item);
    if (record == null || typeof record.title !== "string") {
      continue;
    }
    const title = record.title.trim();
    if (title === "") {
      continue;
    }
    const row: HackernewsStoryRow = { title };
    if (typeof record.score === "number" && Number.isFinite(record.score)) {
      row.score = record.score;
    }
    rows.push(row);
  }
  return rows;
}
