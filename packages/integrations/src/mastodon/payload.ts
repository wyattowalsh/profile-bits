/**
 * Mastodon lookup and statuses. Widgets read the normalized dump. No HTTP.
 */
import * as z from "zod";

export type MastodonProfile = {
  id: string;
  name: string;
  handle: string;
  username: string;
  displayName?: string;
  avatar?: string;
  followersCount?: number;
  statusesCount?: number;
};

export type MastodonPost = {
  label: string;
  time?: string;
};

export type MastodonDump = {
  profile: MastodonProfile;
  posts: readonly MastodonPost[];
};

const AccountSchema = z.object({
  id: z.string(),
  username: z.string(),
  acct: z.string().nullish(),
  display_name: z.string().nullish(),
  avatar: z.string().nullish(),
  followers_count: z.number().finite().nullish(),
  statuses_count: z.number().finite().nullish(),
});

const StatusSchema = z.object({
  id: z.string(),
  created_at: z.string().nullish(),
  content: z.string().nullish(),
});

export function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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

function finiteCount(value: number | null | undefined): number | undefined {
  if (value == null || !Number.isFinite(value)) {
    return undefined;
  }
  return value;
}

export function mastodonAccountId(raw: unknown): string | null {
  const parsed = AccountSchema.safeParse(raw);
  const id = parsed.success ? parsed.data.id.trim() : "";
  if (!/^[0-9]+$/.test(id)) {
    return null;
  }
  return id;
}

/** Lookup body. Null is an empty identity. */
export function parseMastodonAccount(raw: unknown): MastodonProfile | null {
  const id = mastodonAccountId(raw);
  const parsed = AccountSchema.safeParse(raw);
  if (id == null || !parsed.success) {
    return null;
  }
  const username = clean(parsed.data.username);
  if (username === undefined) {
    return null;
  }
  const handle = clean(parsed.data.acct) ?? username;
  const display = clean(parsed.data.display_name);
  const profile: MastodonProfile = {
    id,
    name: display ?? username,
    handle,
    username,
  };
  if (display !== undefined) {
    profile.displayName = display;
  }
  const followers = finiteCount(parsed.data.followers_count);
  if (followers !== undefined) {
    profile.followersCount = followers;
  }
  const statuses = finiteCount(parsed.data.statuses_count);
  if (statuses !== undefined) {
    profile.statusesCount = statuses;
  }
  const avatar = httpsAvatar(parsed.data.avatar);
  if (avatar !== undefined) {
    profile.avatar = avatar;
  }
  return profile;
}

/** Status list. Null is a failed body. An empty array is a quiet account. */
export function parseMastodonPosts(raw: unknown): MastodonPost[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const posts: MastodonPost[] = [];
  for (const item of raw) {
    const parsed = StatusSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const content = parsed.data.content ?? "";
    const label = stripHtml(content);
    if (label.length < 1) {
      continue;
    }
    const post: MastodonPost = { label };
    const time = clean(parsed.data.created_at);
    if (time !== undefined) {
      post.time = time;
    }
    posts.push(post);
  }
  return posts;
}

export function mastodonProfile(payload: unknown): MastodonProfile | null {
  const profile = asRecord(payload)?.profile;
  const parsed = parseMastodonAccount(
    profile == null
      ? profile
      : {
          id: "1",
          username: asRecord(profile)?.handle,
          acct: asRecord(profile)?.handle,
          display_name: asRecord(profile)?.name,
          avatar: asRecord(profile)?.avatar,
        },
  );
  if (parsed == null) {
    return null;
  }
  const record = asRecord(profile);
  const name = clean(
    typeof record?.name === "string" ? record.name : undefined,
  );
  const handle = clean(
    typeof record?.handle === "string" ? record.handle : undefined,
  );
  if (name === undefined || handle === undefined) {
    return null;
  }
  const view: MastodonProfile = {
    id: clean(typeof record?.id === "string" ? record.id : undefined) ?? handle,
    name,
    handle,
    username:
      clean(
        typeof record?.username === "string" ? record.username : undefined,
      ) ?? handle,
  };
  const displayName = clean(
    typeof record?.displayName === "string" ? record.displayName : undefined,
  );
  if (displayName !== undefined) {
    view.displayName = displayName;
  }
  if (
    typeof record?.followersCount === "number" &&
    Number.isFinite(record.followersCount)
  ) {
    view.followersCount = record.followersCount;
  }
  if (
    typeof record?.statusesCount === "number" &&
    Number.isFinite(record.statusesCount)
  ) {
    view.statusesCount = record.statusesCount;
  }
  const avatar = httpsAvatar(
    typeof record?.avatar === "string" ? record.avatar : undefined,
  );
  if (avatar !== undefined) {
    view.avatar = avatar;
  }
  return view;
}

export function mastodonPosts(payload: unknown): MastodonPost[] {
  const posts = asRecord(payload)?.posts;
  if (!Array.isArray(posts)) {
    return [];
  }
  const rows: MastodonPost[] = [];
  for (const item of posts) {
    const record = asRecord(item);
    const label = clean(
      typeof record?.label === "string" ? record.label : undefined,
    );
    if (label === undefined) {
      continue;
    }
    const post: MastodonPost = { label };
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
