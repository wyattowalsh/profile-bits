/**
 * Lemmy `/api/v3/user` body. Widgets read the normalized dump. No HTTP.
 */
import * as z from "zod";

export type LemmyProfile = {
  name: string;
  handle: string;
  avatar?: string;
};

export type LemmyPost = {
  label: string;
  time?: string;
};

export type LemmyDump = {
  profile: LemmyProfile;
  posts: readonly LemmyPost[];
};

const PersonSchema = z.object({
  name: z.string(),
  display_name: z.string().nullish(),
  avatar: z.string().nullish(),
});

const PostSchema = z.object({
  post: z.object({
    name: z.string(),
    published: z.string().nullish(),
  }),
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

export function httpsAvatar(
  value: string | null | undefined,
): string | undefined {
  const trimmed = clean(value);
  if (trimmed === undefined) {
    return undefined;
  }
  try {
    const url = new URL(trimmed);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readProfile(person: unknown): LemmyProfile | null {
  const parsed = PersonSchema.safeParse(person);
  if (!parsed.success) {
    return null;
  }
  const handle = clean(parsed.data.name);
  if (handle === undefined) {
    return null;
  }
  const profile: LemmyProfile = {
    name: clean(parsed.data.display_name) ?? handle,
    handle,
  };
  const avatar = httpsAvatar(parsed.data.avatar);
  if (avatar !== undefined) {
    profile.avatar = avatar;
  }
  return profile;
}

function readPosts(raw: unknown): LemmyPost[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const posts: LemmyPost[] = [];
  for (const item of raw) {
    const parsed = PostSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const label = clean(parsed.data.post.name);
    if (label === undefined) {
      continue;
    }
    const post: LemmyPost = { label };
    const time = clean(parsed.data.post.published);
    if (time !== undefined) {
      post.time = time;
    }
    posts.push(post);
  }
  return posts;
}

/** User body. Null is an empty identity. Posts may be an empty list. */
export function parseLemmyUser(raw: unknown): LemmyDump | null {
  const root = asRecord(raw);
  const personView = asRecord(root?.person_view);
  const profile = readProfile(personView?.person);
  if (profile == null) {
    return null;
  }
  return { profile, posts: readPosts(root?.posts) };
}

export function lemmyProfile(payload: unknown): LemmyProfile | null {
  const profile = asRecord(asRecord(payload)?.profile);
  const name = clean(
    typeof profile?.name === "string" ? profile.name : undefined,
  );
  const handle = clean(
    typeof profile?.handle === "string" ? profile.handle : undefined,
  );
  if (name === undefined || handle === undefined) {
    return null;
  }
  const view: LemmyProfile = { name, handle };
  const avatar = httpsAvatar(
    typeof profile?.avatar === "string" ? profile.avatar : undefined,
  );
  if (avatar !== undefined) {
    view.avatar = avatar;
  }
  return view;
}

export function lemmyPosts(payload: unknown): LemmyPost[] {
  const posts = asRecord(payload)?.posts;
  if (!Array.isArray(posts)) {
    return [];
  }
  const rows: LemmyPost[] = [];
  for (const item of posts) {
    const record = asRecord(item);
    const label = clean(
      typeof record?.label === "string" ? record.label : undefined,
    );
    if (label === undefined) {
      continue;
    }
    const post: LemmyPost = { label };
    const time = clean(
      typeof record?.time === "string" ? record.time : undefined,
    );
    if (time !== undefined) {
      post.time = time;
    }
    rows.push(post);
  }
  return rows;
}
