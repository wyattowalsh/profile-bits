/** Yaml `user` is a Reddit username, not a fetch URL. */

export const REDDIT_USERNAME = /^[A-Za-z0-9_-]{3,20}$/;

export function normalizeRedditUsername(user: string): string | undefined {
  const trimmed = user.trim();
  if (!REDDIT_USERNAME.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
