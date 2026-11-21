/** Yaml `user` is a Launchpad name, not a fetch URL. */

const LAUNCHPAD_USER = /^[a-z0-9][a-z0-9+.-]{0,63}$/;

export function normalizeLaunchpadUser(user: string): string | undefined {
  const trimmed = user.trim().replace(/^~/, "").toLowerCase();
  if (!LAUNCHPAD_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
