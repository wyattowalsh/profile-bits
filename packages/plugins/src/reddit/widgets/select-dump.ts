/**
 * Reddit widgets select from the cached dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 */

export type KarmaRow = {
  label: string;
  value: number;
};

const KARMA_FIELDS = [
  ["link_karma", "Link"],
  ["comment_karma", "Comment"],
  ["total_karma", "Total"],
] as const;

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function karmaRows(payload: unknown): KarmaRow[] {
  const about = asDumpRecord(asDumpRecord(payload)?.about);
  const data = asDumpRecord(about?.data);
  if (data == null) {
    return [];
  }
  const rows: KarmaRow[] = [];
  for (const [key, label] of KARMA_FIELDS) {
    const value = data[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      rows.push({ label, value });
    }
  }
  return rows;
}

export type RedditPostItem = {
  title: string;
  meta?: string;
};

function postMeta(post: Record<string, unknown>): string | undefined {
  const parts: string[] = [];
  const subreddit = post.subreddit;
  if (typeof subreddit === "string" && subreddit !== "") {
    parts.push(subreddit.startsWith("r/") ? subreddit : `r/${subreddit}`);
  }
  const score = post.score;
  if (typeof score === "number" && Number.isFinite(score)) {
    parts.push(String(score));
  }
  if (parts.length === 0) {
    return undefined;
  }
  return parts.join(" · ");
}

export function redditPosts(payload: unknown): RedditPostItem[] {
  const posts = asDumpRecord(payload)?.posts;
  if (!Array.isArray(posts)) {
    return [];
  }
  const items: RedditPostItem[] = [];
  for (const entry of posts) {
    const post = asDumpRecord(entry);
    if (post == null || typeof post.title !== "string" || post.title === "") {
      continue;
    }
    const meta = postMeta(post);
    if (meta === undefined) {
      items.push({ title: post.title });
    } else {
      items.push({ title: post.title, meta });
    }
  }
  return items;
}
