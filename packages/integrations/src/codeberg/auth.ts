/**
 * Codeberg public API. Auth optional. A missing token still fetches.
 * A present token is `Authorization: Bearer`. The secret is not a yaml value.
 */
import { CODEBERG_AUTH } from "../../../core/src/catalog/codeberg.ts";

export { CODEBERG_AUTH };

/** Optional auth: empty / missing tokens do not fail the job. */
export function assertCodebergActionToken(
  _token: string | undefined | null,
): void {}

export function codebergToken(token?: string | null): string | undefined {
  const trimmed = token?.trim() ?? "";
  if (trimmed.length < 1) {
    return undefined;
  }
  return trimmed;
}

/** Missing token emits no Authorization header. */
export function codebergAuthorizationHeader(
  token?: string | null,
): Readonly<Record<string, string>> {
  const value = codebergToken(token);
  if (value === undefined) {
    return {};
  }
  return { Authorization: `Bearer ${value}` };
}

/** Optional auth still fetches when the token is missing. */
export function codebergRequiresAuthorization(): boolean {
  return false;
}

export function codebergAuthMode(token?: string | null): "none" | "bearer" {
  return codebergToken(token) === undefined ? "none" : "bearer";
}
