/**
 * SourceHut meta.sr.ht GraphQL user payload.
 * Widgets select the user and repositories. No HTTP.
 */
import * as z from "zod";

export type SourcehutRepo = {
  name: string;
  description?: string;
  visibility?: string;
};

export type SourcehutUser = {
  username: string;
  canonicalName?: string;
  url?: string;
  location?: string;
  bio?: string;
};

export type SourcehutDump = {
  user: SourcehutUser;
  repositories?: readonly SourcehutRepo[];
};

const RepoSchema = z.object({
  name: z.string(),
  description: z.string().nullish(),
  visibility: z.string().nullish(),
});

const UserSchema = z.object({
  username: z.string(),
  canonicalName: z.string().nullish(),
  url: z.string().nullish(),
  location: z.string().nullish(),
  bio: z.string().nullish(),
  repositories: z
    .object({
      results: z.array(z.unknown()).nullish(),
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readRepo(raw: unknown): SourcehutRepo | null {
  const parsed = RepoSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const name = parsed.data.name.trim();
  if (name.length < 1) {
    return null;
  }
  const repo: SourcehutRepo = { name };
  const description = clean(parsed.data.description);
  if (description !== undefined) {
    repo.description = description;
  }
  const visibility = clean(parsed.data.visibility);
  if (visibility !== undefined) {
    repo.visibility = visibility;
  }
  return repo;
}

function readUser(raw: unknown): {
  user: SourcehutUser;
  repositories?: SourcehutRepo[];
} | null {
  const parsed = UserSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const username = parsed.data.username.trim();
  if (username.length < 1) {
    return null;
  }
  const user: SourcehutUser = { username };
  const canonicalName = clean(parsed.data.canonicalName);
  if (canonicalName !== undefined) {
    user.canonicalName = canonicalName;
  }
  const url = clean(parsed.data.url);
  if (url !== undefined) {
    user.url = url;
  }
  const location = clean(parsed.data.location);
  if (location !== undefined) {
    user.location = location;
  }
  const bio = clean(parsed.data.bio);
  if (bio !== undefined) {
    user.bio = bio;
  }
  if (parsed.data.repositories == null) {
    return { user };
  }
  const repositories: SourcehutRepo[] = [];
  for (const item of parsed.data.repositories.results ?? []) {
    const repo = readRepo(item);
    if (repo != null) {
      repositories.push(repo);
    }
  }
  return { user, repositories };
}

/** GraphQL `{ data: { user } }`. Null is an empty identity. */
export function parseSourcehutDump(raw: unknown): SourcehutDump | null {
  const data = asRecord(asRecord(raw)?.data);
  const read = readUser(data?.user);
  if (read == null) {
    return null;
  }
  const dump: SourcehutDump = { user: read.user };
  if (read.repositories !== undefined) {
    dump.repositories = read.repositories;
  }
  return dump;
}

/** Widget helper. Does not invent profile fields the dump omits. */
export function sourcehutUser(payload: unknown): SourcehutUser | null {
  return readUser(asRecord(payload)?.user)?.user ?? null;
}

/**
 * Widget helper.
 * Undefined when the dump omits repositories. An empty list is present.
 */
export function sourcehutRepositories(
  payload: unknown,
): readonly SourcehutRepo[] | undefined {
  const record = asRecord(payload);
  if (record == null || !("repositories" in record)) {
    return undefined;
  }
  if (!Array.isArray(record.repositories)) {
    return undefined;
  }
  const rows: SourcehutRepo[] = [];
  for (const item of record.repositories) {
    const repo = readRepo(item);
    if (repo != null) {
      rows.push(repo);
    }
  }
  return rows;
}
