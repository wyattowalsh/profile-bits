/** Yaml `user` is a Codeforces handle, not a fetch URL. */

export const CODEFORCES_USER = /^[A-Za-z0-9_.-]{1,24}$/;

export function normalizeCodeforcesUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!CODEFORCES_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
