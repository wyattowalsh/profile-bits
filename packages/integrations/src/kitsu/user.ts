/** Yaml `user` is a Kitsu username, not a fetch URL. */

export const KITSU_USER = /^[A-Za-z0-9_-]{1,40}$/;

export function normalizeKitsuUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!KITSU_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
