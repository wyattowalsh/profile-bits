/** Yaml `package` is the CRAN identity, not a fetch URL. */

const NAME = /^[A-Za-z][A-Za-z0-9.]{0,63}$/;

export function normalizeCranPackage(value: string): string | undefined {
  const trimmed = value.trim();
  if (!NAME.test(trimmed) || trimmed.includes("..")) {
    return undefined;
  }
  return trimmed;
}
