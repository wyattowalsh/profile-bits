/** Yaml `user` is a username or id, not a fetch URL. */

export const CODEWARS_USER = /^[A-Za-z0-9_-]{1,64}$/;

export function normalizeCodewarsUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!CODEWARS_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
