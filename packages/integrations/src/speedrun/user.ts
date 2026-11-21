/** Yaml `user` is a speedrun.com username, not a fetch URL. */

export const SPEEDRUN_USER = /^[A-Za-z0-9_-]{1,32}$/;

export function normalizeSpeedrunUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!SPEEDRUN_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
