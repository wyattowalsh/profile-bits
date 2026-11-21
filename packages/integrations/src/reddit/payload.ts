/**
 * Reddit about.json plus a posts array.
 * about.json does not include posts; the client fills `posts` from
 * submitted.json. Extra keys on about and on each post stay.
 */

export type RedditDump = {
  about: Record<string, unknown>;
  posts: Record<string, unknown>[];
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/** Posts already present on about.json. Null when the key is absent. */
export function postsIncludedInAbout(
  about: Record<string, unknown>,
): unknown[] | null {
  if (Array.isArray(about.posts)) {
    return about.posts;
  }
  const data = asDumpRecord(about.data);
  if (data != null && Array.isArray(data.posts)) {
    return data.posts;
  }
  return null;
}

export function postRecord(item: unknown): Record<string, unknown> | null {
  const record = asDumpRecord(item);
  if (record == null) {
    return null;
  }
  const nested = asDumpRecord(record.data);
  if (
    nested != null &&
    typeof nested.title === "string" &&
    nested.title !== ""
  ) {
    return nested;
  }
  if (typeof record.title === "string" && record.title !== "") {
    return record;
  }
  return null;
}

export function postsFromList(
  items: readonly unknown[],
): Record<string, unknown>[] {
  const posts: Record<string, unknown>[] = [];
  for (const item of items) {
    const post = postRecord(item);
    if (post != null) {
      posts.push(post);
    }
  }
  return posts;
}

export function postsFromSubmitted(body: unknown): Record<string, unknown>[] {
  const root = asDumpRecord(body);
  const data = asDumpRecord(root?.data);
  const children = data?.children;
  if (!Array.isArray(children)) {
    return [];
  }
  return postsFromList(children);
}

export function parseRedditDump(raw: {
  about: unknown;
  posts: readonly Record<string, unknown>[];
}): RedditDump | null {
  const about = asDumpRecord(raw.about);
  if (about == null) {
    return null;
  }
  const data = asDumpRecord(about.data);
  const name = data?.name;
  if (typeof name !== "string" || name === "") {
    return null;
  }
  return { about, posts: [...raw.posts] };
}
