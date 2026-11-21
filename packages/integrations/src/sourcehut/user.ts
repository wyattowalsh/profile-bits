/** Yaml `user` is a SourceHut username, not a fetch URL. */

const SOURCEHUT_USER = /^[a-z][a-z0-9_-]{0,63}$/;

export function normalizeSourcehutUser(user: string): string | undefined {
  const trimmed = user.trim().replace(/^~/, "").toLowerCase();
  if (!SOURCEHUT_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
