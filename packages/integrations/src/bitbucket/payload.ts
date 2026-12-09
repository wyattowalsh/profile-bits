/**
 * Bitbucket user plus repository page. Widgets select. No HTTP.
 * The avatar is an https URL from the payload. The client does not fetch it.
 * An empty repository page is a user with no repositories.
 */
function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

function count(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function presentCount(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  if (!Object.hasOwn(record, key)) {
    return undefined;
  }
  return count(record[key]);
}

function firstText(value: unknown): string | undefined {
  const direct = cleanText(value);
  if (direct !== undefined) {
    return direct;
  }
  if (!Array.isArray(value)) {
    return undefined;
  }
  for (const item of value) {
    const text = cleanText(item);
    if (text !== undefined) {
      return text;
    }
  }
  return undefined;
}

type StatRow = { label: string; value: string | number };

function pushText(
  stats: StatRow[],
  label: string,
  value: string | undefined,
): void {
  if (value !== undefined) {
    stats.push({ label, value });
  }
}

function pushCount(
  stats: StatRow[],
  label: string,
  value: number | undefined,
): void {
  if (value !== undefined) {
    stats.push({ label, value });
  }
}

export type BitbucketRepo = { title: string; meta?: string };

export type BitbucketDump = {
  name: string;
  avatar?: string;
  repos: readonly BitbucketRepo[];
};

export type BitbucketUser = {
  name: string;
  avatar?: string;
};

export type BitbucketRepos = {
  heading: string;
  items: readonly BitbucketRepo[];
};

const REPO_LIMIT = 8;

function httpsUrl(value: unknown): string | undefined {
  const text = cleanText(value);
  if (text === undefined || !text.startsWith("https://")) {
    return undefined;
  }
  try {
    const url = new URL(text);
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

function reposOf(raw: unknown): BitbucketRepo[] | null {
  const values = asRecord(raw)?.values;
  if (!Array.isArray(values)) {
    return null;
  }
  const items: BitbucketRepo[] = [];
  for (const item of values) {
    if (items.length >= REPO_LIMIT) {
      break;
    }
    const rec = asRecord(item);
    if (rec == null) {
      continue;
    }
    const title = cleanText(rec.name) ?? cleanText(rec.full_name);
    if (title === undefined) {
      continue;
    }
    const row: BitbucketRepo = { title };
    const language = cleanText(rec.language);
    if (language !== undefined) {
      row.meta = language;
    }
    items.push(row);
  }
  return items;
}

export function parseBitbucketDump(input: {
  user: string;
  profile: unknown;
  repos: unknown;
}): BitbucketDump | null {
  const profile = asRecord(input.profile);
  if (profile == null || input.user.trim().length < 1) {
    return null;
  }
  const name =
    cleanText(profile.display_name) ??
    cleanText(profile.nickname) ??
    cleanText(profile.username);
  if (name === undefined) {
    return null;
  }
  const repos = reposOf(input.repos);
  if (repos == null) {
    return null;
  }
  const dump: BitbucketDump = { name, repos };
  const links = asRecord(profile.links);
  const avatar = httpsUrl(asRecord(links?.avatar)?.href);
  if (avatar !== undefined) {
    dump.avatar = avatar;
  }
  return dump;
}

export function bitbucketUser(payload: unknown): BitbucketUser | null {
  const dump = asRecord(payload);
  const name = cleanText(dump?.name);
  if (dump == null || name == null) {
    return null;
  }
  const avatar = httpsUrl(dump.avatar);
  if (avatar === undefined) {
    return { name };
  }
  return { name, avatar };
}

export function bitbucketRepos(payload: unknown): BitbucketRepos | null {
  const dump = asRecord(payload);
  const heading = cleanText(dump?.name);
  const repos = dump?.repos;
  if (dump == null || heading == null || !Array.isArray(repos)) {
    return null;
  }
  const items: BitbucketRepo[] = [];
  for (const item of repos) {
    const rec = asRecord(item);
    const title = cleanText(rec?.title);
    if (rec == null || title == null) {
      continue;
    }
    const row: BitbucketRepo = { title };
    const meta = cleanText(rec.meta);
    if (meta !== undefined) {
      row.meta = meta;
    }
    items.push(row);
  }
  if (items.length < 1) {
    return null;
  }
  return { heading, items };
}
