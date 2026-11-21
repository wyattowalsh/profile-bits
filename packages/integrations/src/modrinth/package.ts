/** Yaml `package` is the Modrinth identity, not a fetch URL. */

const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export function normalizeModrinthPackage(value: string): string | undefined {
  const trimmed = value.trim();
  if (!NAME.test(trimmed) || trimmed.includes("..")) {
    return undefined;
  }
  return trimmed;
}
