/** Yaml `package` is the Hex identity, not a fetch URL. */

const NAME = /^[a-z][a-z0-9_]{0,63}$/;

export function normalizeHexpmPackage(value: string): string | undefined {
  const trimmed = value.trim();
  if (!NAME.test(trimmed) || trimmed.includes("..")) {
    return undefined;
  }
  return trimmed;
}
