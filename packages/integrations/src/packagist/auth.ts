/**
 * Packagist public API. Auth none. Never Authorization.
 */
import { PACKAGIST_AUTH } from "../../../core/src/catalog/packagist.ts";

export { PACKAGIST_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertPackagistActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function packagistAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function packagistRequiresAuthorization(): boolean {
  return PACKAGIST_AUTH !== "none";
}
