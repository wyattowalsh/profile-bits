import * as z from "zod";

export const DEVTO_ARTICLE_LIMIT = 5;

export type DevtoArticle = {
  id: number;
  title: string;
  url?: string;
  reactions?: number;
};

export type DevtoIdentity = {
  username: string;
  id?: number;
  name?: string;
};

export type DevtoDump = {
  user: DevtoIdentity;
  articles: DevtoArticle[];
};

const DevtoUserResponseSchema = z.object({
  id: z.number().int().optional(),
  username: z.string().optional(),
  name: z.string().optional(),
});

const DevtoArticleResponseSchema = z.object({
  id: z.number().int(),
  title: z.string().optional(),
  url: z.string().optional(),
  public_reactions_count: z.number().finite().optional(),
});

export function parseDevtoUser(raw: unknown): DevtoIdentity | null {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const parsed = DevtoUserResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const username = parsed.data.username?.trim() ?? "";
  if (username.length < 1) {
    return null;
  }
  const identity: DevtoIdentity = { username };
  if (parsed.data.id !== undefined) {
    identity.id = parsed.data.id;
  }
  const name = parsed.data.name?.trim() ?? "";
  if (name !== "") {
    identity.name = name;
  }
  return identity;
}

export function parseDevtoArticle(raw: unknown): DevtoArticle | null {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const parsed = DevtoArticleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const title = parsed.data.title?.trim() ?? "";
  if (
    title === "" ||
    !Number.isSafeInteger(parsed.data.id) ||
    parsed.data.id < 1
  ) {
    return null;
  }
  const article: DevtoArticle = { id: parsed.data.id, title };
  const url = parsed.data.url?.trim() ?? "";
  if (url !== "") {
    article.url = url;
  }
  if (parsed.data.public_reactions_count !== undefined) {
    article.reactions = parsed.data.public_reactions_count;
  }
  return article;
}

export function parseDevtoArticles(
  raw: unknown,
  limit = DEVTO_ARTICLE_LIMIT,
): DevtoArticle[] | null {
  if (!Array.isArray(raw) || !Number.isSafeInteger(limit) || limit < 1) {
    return null;
  }
  const articles: DevtoArticle[] = [];
  for (const item of raw) {
    if (articles.length >= limit) {
      break;
    }
    const article = parseDevtoArticle(item);
    if (article != null) {
      articles.push(article);
    }
  }
  return articles;
}
