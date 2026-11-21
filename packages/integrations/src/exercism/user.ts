/** Yaml `user` is an Exercism handle, not a fetch URL. */

export const EXERCISM_USER = /^[A-Za-z0-9_-]{1,40}$/;

export function normalizeExercismUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!EXERCISM_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
