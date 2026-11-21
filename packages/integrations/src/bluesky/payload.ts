import * as z from "zod";

export const BLUESKY_POST_LIMIT = 5;
const POST_TYPE = "app.bsky.feed.post";

export type BlueskyProfile = {
  handle: string;
  displayName?: string;
  avatar?: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
};

export type BlueskyPost = {
  text: string;
  createdAt?: string;
  likeCount?: number;
};

export type BlueskyDump = {
  profile: BlueskyProfile;
  posts: BlueskyPost[];
};

const BlueskyProfileResponseSchema = z.object({
  handle: z.string(),
  displayName: z.string().optional(),
  avatar: z.string().optional(),
  followersCount: z.number().finite().optional(),
  followsCount: z.number().finite().optional(),
  postsCount: z.number().finite().optional(),
});

const BlueskyFeedItemSchema = z.object({
  post: z
    .object({
      likeCount: z.number().finite().optional(),
      record: z
        .object({
          $type: z.string().optional(),
          text: z.string().optional(),
          createdAt: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export function parseBlueskyProfile(raw: unknown): BlueskyProfile | null {
  if (raw == null) {
    return null;
  }
  const parsed = BlueskyProfileResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const handle = parsed.data.handle.trim();
  if (handle.length < 1) {
    return null;
  }
  const profile: BlueskyProfile = { handle };
  const displayName = parsed.data.displayName?.trim() ?? "";
  if (displayName.length > 0) {
    profile.displayName = displayName;
  }
  const avatar = parsed.data.avatar?.trim() ?? "";
  if (avatar.startsWith("https://")) {
    profile.avatar = avatar;
  }
  if (parsed.data.followersCount !== undefined) {
    profile.followersCount = parsed.data.followersCount;
  }
  if (parsed.data.followsCount !== undefined) {
    profile.followsCount = parsed.data.followsCount;
  }
  if (parsed.data.postsCount !== undefined) {
    profile.postsCount = parsed.data.postsCount;
  }
  return profile;
}

export function parseBlueskyPost(raw: unknown): BlueskyPost | null {
  if (raw == null) {
    return null;
  }
  const parsed = BlueskyFeedItemSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const record = parsed.data.post?.record;
  const text = record?.text?.trim() ?? "";
  const recordType = record?.$type;
  if (
    text.length < 1 ||
    (recordType !== undefined && recordType !== POST_TYPE)
  ) {
    return null;
  }
  const post: BlueskyPost = { text };
  const createdAt = record?.createdAt?.trim() ?? "";
  if (createdAt.length > 0) {
    post.createdAt = createdAt;
  }
  const likeCount = parsed.data.post?.likeCount;
  if (likeCount !== undefined) {
    post.likeCount = likeCount;
  }
  return post;
}

export function parseBlueskyPosts(raw: unknown): BlueskyPost[] {
  const posts: BlueskyPost[] = [];
  for (const item of feedItems(raw)) {
    if (posts.length >= BLUESKY_POST_LIMIT) {
      break;
    }
    const post = parseBlueskyPost(item);
    if (post != null) {
      posts.push(post);
    }
  }
  return posts;
}

function feedItems(raw: unknown): unknown[] {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return [];
  }
  if (!("feed" in raw)) {
    return [];
  }
  const feed = raw.feed;
  return Array.isArray(feed) ? feed : [];
}
