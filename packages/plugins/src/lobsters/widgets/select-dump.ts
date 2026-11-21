/**
 * Lobsters widgets select from the cached user dump.
 * Extra keys MUST NOT fail. Widgets MUST NOT perform HTTP.
 */

export const STORY_LIST_LIMIT = 4;

/** Same shape as the bits `List` item. The barrel does not export that type. */
export type LobstersListItem = {
  readonly title: string;
  readonly meta?: string;
};

export type LobstersStoryQuote = {
  kind: "quote";
  text: string;
  attribution: string;
};

export type LobstersStoryList = {
  kind: "list";
  items: readonly LobstersListItem[];
};

type StoryRow = {
  title: string;
  score?: number;
  description?: string;
};

export function asDumpRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/** Finite karma, including 0 and negatives. Omitted karma stays omitted. */
export function lobstersKarma(payload: unknown): number | null {
  const dump = asDumpRecord(payload);
  const karma = dump?.karma;
  if (typeof karma !== "number" || !Number.isFinite(karma)) {
    return null;
  }
  return karma;
}

function storyRow(value: unknown): StoryRow | null {
  const record = asDumpRecord(value);
  if (record == null) {
    return null;
  }
  const title = record.title;
  if (typeof title !== "string" || title.trim() === "") {
    return null;
  }
  const row: StoryRow = { title };
  if (typeof record.score === "number" && Number.isFinite(record.score)) {
    row.score = record.score;
  }
  const plain = record.description_plain;
  if (typeof plain === "string" && plain.trim() !== "") {
    row.description = plain.trim();
  }
  return row;
}

function listItem(story: StoryRow): LobstersListItem {
  if (story.score === undefined) {
    return { title: story.title };
  }
  return { title: story.title, meta: String(story.score) };
}

/**
 * One story with a plain description is a quote.
 * Any other titled stories are a list, capped at four.
 */
export function lobstersStories(
  payload: unknown,
): LobstersStoryQuote | LobstersStoryList | null {
  const dump = asDumpRecord(payload);
  const raw = dump?.stories;
  if (!Array.isArray(raw)) {
    return null;
  }
  const stories: StoryRow[] = [];
  for (const item of raw) {
    const row = storyRow(item);
    if (row != null) {
      stories.push(row);
    }
  }
  const only = stories[0];
  if (stories.length === 1 && only?.description !== undefined) {
    return {
      kind: "quote",
      text: only.description,
      attribution: only.title,
    };
  }
  if (stories.length === 0) {
    return null;
  }
  return {
    kind: "list",
    items: stories.slice(0, STORY_LIST_LIMIT).map(listItem),
  };
}
