/** Yaml `package` is a crate name, not a fetch URL. */

export const CRATES_PACKAGE = /^[A-Za-z0-9_-]{1,64}$/;

export function normalizeCrateName(crateName: string): string | undefined {
  const trimmed = crateName.trim();
  if (!CRATES_PACKAGE.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
