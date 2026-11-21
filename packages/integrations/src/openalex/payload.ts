/**
 * OpenAlex author payload. Widgets select works_count and cited_by_count.
 * No HTTP. Omitted counts stay omitted. Explicit 0 is kept.
 */
import * as z from "zod";

export type OpenalexAuthor = {
  id?: string;
  displayName?: string;
  worksCount?: number;
  citedByCount?: number;
};

export type OpenalexDump = {
  author: OpenalexAuthor;
};

const AuthorSchema = z.object({
  id: z.string().nullish(),
  display_name: z.string().nullish(),
  works_count: z.number().finite().nullish(),
  cited_by_count: z.number().finite().nullish(),
});

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanText(value: string | null | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

/** Author object. Null when the payload has no identity and no counts. */
export function parseOpenalexAuthor(raw: unknown): OpenalexAuthor | null {
  const parsed = AuthorSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const author: OpenalexAuthor = {};
  const id = cleanText(parsed.data.id);
  if (id !== undefined) {
    author.id = id;
  }
  const displayName = cleanText(parsed.data.display_name);
  if (displayName !== undefined) {
    author.displayName = displayName;
  }
  if (parsed.data.works_count != null) {
    author.worksCount = parsed.data.works_count;
  }
  if (parsed.data.cited_by_count != null) {
    author.citedByCount = parsed.data.cited_by_count;
  }
  if (
    author.id === undefined &&
    author.displayName === undefined &&
    author.worksCount === undefined &&
    author.citedByCount === undefined
  ) {
    return null;
  }
  return author;
}

const DumpAuthorSchema = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  worksCount: z.number().finite().nullish(),
  citedByCount: z.number().finite().nullish(),
});

export function openalexAuthor(payload: unknown): OpenalexAuthor | null {
  const parsed = DumpAuthorSchema.safeParse(asRecord(payload)?.author);
  if (!parsed.success) {
    return null;
  }
  const author: OpenalexAuthor = {};
  const id = cleanText(parsed.data.id);
  if (id !== undefined) {
    author.id = id;
  }
  const displayName = cleanText(parsed.data.displayName);
  if (displayName !== undefined) {
    author.displayName = displayName;
  }
  if (parsed.data.worksCount != null) {
    author.worksCount = parsed.data.worksCount;
  }
  if (parsed.data.citedByCount != null) {
    author.citedByCount = parsed.data.citedByCount;
  }
  if (
    author.id === undefined &&
    author.displayName === undefined &&
    author.worksCount === undefined &&
    author.citedByCount === undefined
  ) {
    return null;
  }
  return author;
}
