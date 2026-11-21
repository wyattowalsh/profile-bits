/**
 * Bluesky widgets read the cached dump. No HTTP.
 */

export const POST_LIMIT = 5;

export type BlueskyProfileRow = {
  handle: string;
  displayName?: string;
  avatar?: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
};

export type BlueskyPostRow = {
  text: string;
  createdAt?: string;
  likeCount?: number;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function blueskyProfile(payload: unknown): BlueskyProfileRow | null {
  const profile = asDumpRecord(asDumpRecord(payload)?.profile);
  if (profile == null) {
    return null;
  }
  const handle = profile.handle;
  if (typeof handle !== "string" || handle.trim() === "") {
    return null;
  }
  const row: BlueskyProfileRow = { handle: handle.trim() };
  const displayName = textValue(profile.displayName);
  if (displayName !== undefined) {
    row.displayName = displayName;
  }
  const avatar = textValue(profile.avatar);
  if (avatar !== undefined) {
    row.avatar = avatar;
  }
  const followersCount = finiteNumber(profile.followersCount);
  if (followersCount !== undefined) {
    row.followersCount = followersCount;
  }
  const followsCount = finiteNumber(profile.followsCount);
  if (followsCount !== undefined) {
    row.followsCount = followsCount;
  }
  const postsCount = finiteNumber(profile.postsCount);
  if (postsCount !== undefined) {
    row.postsCount = postsCount;
  }
  return row;
}

export function blueskyPosts(payload: unknown): BlueskyPostRow[] {
  const posts = asDumpRecord(payload)?.posts;
  if (!Array.isArray(posts)) {
    return [];
  }
  const rows: BlueskyPostRow[] = [];
  for (const item of posts) {
    if (rows.length >= POST_LIMIT) {
      break;
    }
    const record = asDumpRecord(item);
    if (record == null) {
      continue;
    }
    const text = textValue(record.text);
    if (text === undefined) {
      continue;
    }
    const row: BlueskyPostRow = { text };
    const createdAt = textValue(record.createdAt);
    if (createdAt !== undefined) {
      row.createdAt = createdAt;
    }
    const likeCount = finiteNumber(record.likeCount);
    if (likeCount !== undefined) {
      row.likeCount = likeCount;
    }
    rows.push(row);
  }
  return rows;
}

function textValue(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return undefined;
}
