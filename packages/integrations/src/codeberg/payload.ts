/**
 * Codeberg user and repository payloads. No HTTP.
 */
import * as z from "zod";

export type CodebergRepo = {
  title: string;
  meta?: string;
  stars?: number;
};

export type CodebergDump = {
  login: string;
  repos: readonly CodebergRepo[];
  stars?: number;
};

const UserSchema = z.object({
  login: z.string(),
  starred_repos_count: z.number().finite().nullish(),
});

const RepoSchema = z.object({
  name: z.string(),
  stars_count: z.number().finite().nullish(),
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

/** User body. Null is an empty identity. */
export function parseCodebergUser(raw: unknown): {
  login: string;
  stars?: number;
} | null {
  const parsed = UserSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const login = clean(parsed.data.login);
  if (login === undefined) {
    return null;
  }
  const user: { login: string; stars?: number } = { login };
  const stars = count(parsed.data.starred_repos_count);
  if (stars !== undefined) {
    user.stars = stars;
  }
  return user;
}

/** Repository list. Null is a failed body. */
export function parseCodebergRepos(raw: unknown): CodebergRepo[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const repos: CodebergRepo[] = [];
  for (const item of raw) {
    const parsed = RepoSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const title = clean(parsed.data.name);
    if (title === undefined) {
      continue;
    }
    const repo: CodebergRepo = { title };
    const stars = count(parsed.data.stars_count);
    if (stars !== undefined) {
      repo.stars = stars;
      repo.meta = `${String(stars)} stars`;
    }
    repos.push(repo);
  }
  return repos;
}

export function codebergRepos(payload: unknown): CodebergRepo[] {
  const repos = asRecord(payload)?.repos;
  if (!Array.isArray(repos)) {
    return [];
  }
  const rows: CodebergRepo[] = [];
  for (const item of repos) {
    const record = asRecord(item);
    const title = clean(
      typeof record?.title === "string" ? record.title : undefined,
    );
    if (title === undefined) {
      continue;
    }
    const row: CodebergRepo = { title };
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

/** User `starred_repos_count`. Undefined when the dump omits it. Zero stays zero. */
export function codebergStars(payload: unknown): number | undefined {
  const value = asRecord(payload)?.stars;
  if (typeof value !== "number") {
    return undefined;
  }
  return count(value);
}
