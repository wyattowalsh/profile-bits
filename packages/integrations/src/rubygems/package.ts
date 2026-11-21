/** Yaml `package` is the RubyGems identity, not a fetch URL. */

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,213}$/;

export function normalizeRubygemsPackage(value: string): string | undefined {
  const trimmed = value.trim();
  if (!NAME.test(trimmed) || trimmed.includes("..")) {
    return undefined;
  }
  return trimmed;
}
