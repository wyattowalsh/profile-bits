/** Yaml `user` is the Bitbucket identity, not a fetch URL. */

const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/;

export function normalizeBitbucketUser(value: string): string | undefined {
  const trimmed = value.trim();
  if (!NAME.test(trimmed) || trimmed.includes("..")) {
    return undefined;
  }
  return trimmed;
}
