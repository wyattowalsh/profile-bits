/**
 * Hashnode GraphQL `user` payload. Widgets read the normalized dump. No HTTP.
 */
import * as z from "zod";

export type HashnodePost = {
  title: string;
  meta?: string;
};

export type HashnodeDump = {
  username: string;
  posts: readonly HashnodePost[];
  followersCount?: number;
};

const PostNodeSchema = z.object({
  title: z.string(),
  url: z.string().nullish(),
  publishedAt: z.string().nullish(),
  reactionCount: z.number().finite().nullish(),
});

const UserSchema = z.object({
  username: z.string(),
  followersCount: z.number().finite().nullish(),
  posts: z
    .object({
      nodes: z.array(z.unknown()).nullish(),
    })
    .nullish(),
});

function clean(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function count(value: number | null | undefined): number | undefined {
  if (value == null || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readPost(raw: unknown): HashnodePost | null {
  const parsed = PostNodeSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const title = clean(parsed.data.title);
  if (title === undefined) {
    return null;
  }
  const published = clean(parsed.data.publishedAt);
  const reactions = count(parsed.data.reactionCount);
  const parts: string[] = [];
  if (published !== undefined) {
    parts.push(published);
  }
  if (reactions !== undefined) {
    parts.push(`${String(reactions)} reactions`);
  }
  const post: HashnodePost = { title };
  if (parts.length > 0) {
    post.meta = parts.join(" · ");
  }
  return post;
}

/** GraphQL `data`. Null is an empty identity. */
export function parseHashnodeData(raw: unknown): HashnodeDump | null {
  const data = asRecord(raw);
  const parsed = UserSchema.safeParse(data?.user);
  if (!parsed.success) {
    return null;
  }
  const username = clean(parsed.data.username);
  if (username === undefined) {
    return null;
  }
  const nodes = parsed.data.posts?.nodes ?? [];
  const posts: HashnodePost[] = [];
  for (const node of nodes) {
    const post = readPost(node);
    if (post != null) {
      posts.push(post);
    }
  }
  const dump: HashnodeDump = { username, posts };
  const followers = count(parsed.data.followersCount);
  if (followers !== undefined) {
    dump.followersCount = followers;
  }
  return dump;
}

export function hashnodePosts(payload: unknown): HashnodePost[] {
  const posts = asRecord(payload)?.posts;
  if (!Array.isArray(posts)) {
    return [];
  }
  const rows: HashnodePost[] = [];
  for (const item of posts) {
    const record = asRecord(item);
    const title = clean(
      typeof record?.title === "string" ? record.title : undefined,
    );
    if (title === undefined) {
      continue;
    }
    const row: HashnodePost = { title };
    const meta = clean(
      typeof record?.meta === "string" ? record.meta : undefined,
    );
    if (meta !== undefined) {
      row.meta = meta;
    }
    rows.push(row);
  }
  return rows;
}

/** Undefined when the dump omits followers. Zero stays zero. */
export function hashnodeFollowers(payload: unknown): number | undefined {
  const value = asRecord(payload)?.followersCount;
  if (typeof value !== "number") {
    return undefined;
  }
  return count(value);
}
