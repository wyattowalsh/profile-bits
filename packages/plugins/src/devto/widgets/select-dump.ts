/**
 * Dev.to widgets read the cached dump. No HTTP.
 */

export const ARTICLE_LIMIT = 5;

export type DevtoArticleRow = {
  title: string;
  reactions?: number;
};

export type DevtoReactionSummary = {
  username: string;
  reactions: number;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function devtoArticles(payload: unknown): DevtoArticleRow[] {
  const articles = asDumpRecord(payload)?.articles;
  if (!Array.isArray(articles)) {
    return [];
  }
  const rows: DevtoArticleRow[] = [];
  for (const item of articles) {
    if (rows.length >= ARTICLE_LIMIT) {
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
    const row: DevtoArticleRow = { title };
    if (
      typeof record.reactions === "number" &&
      Number.isFinite(record.reactions)
    ) {
      row.reactions = record.reactions;
    }
    rows.push(row);
  }
  return rows;
}

export function devtoReactions(payload: unknown): DevtoReactionSummary | null {
  const user = asDumpRecord(asDumpRecord(payload)?.user);
  if (user == null || typeof user.username !== "string") {
    return null;
  }
  const username = user.username.trim();
  if (username === "") {
    return null;
  }
  let total = 0;
  let saw = false;
  for (const article of devtoArticles(payload)) {
    if (article.reactions === undefined) {
      continue;
    }
    total += article.reactions;
    saw = true;
  }
  if (!saw) {
    return null;
  }
  return { username, reactions: total };
}
