/** Yaml `user` is a Lobsters username, not a fetch URL. */

export const LOBSTERS_USER = /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/;

export function normalizeLobstersUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!LOBSTERS_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
