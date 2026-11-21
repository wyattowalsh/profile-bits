/** Yaml `package` is the Packagist identity, not a fetch URL. */

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,213}$/;

export function normalizePackagistPackage(value: string): string | undefined {
  const trimmed = value.trim();
  const parts = trimmed.split("/");
  if (parts.length !== 2) {
    return undefined;
  }
  const vendor = parts[0];
  const name = parts[1];
  if (vendor === undefined || name === undefined) {
    return undefined;
  }
  if (!SEGMENT.test(vendor) || !SEGMENT.test(name)) {
    return undefined;
  }
  if (vendor.includes("..") || name.includes("..")) {
    return undefined;
  }
  return `${vendor}/${name}`;
}
