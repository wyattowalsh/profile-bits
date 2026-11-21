/** Yaml `user` is a Monkeytype username, not a fetch URL. */

export const MONKEYTYPE_USER = /^[A-Za-z0-9_.-]{1,30}$/;

export function normalizeMonkeytypeUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!MONKEYTYPE_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
