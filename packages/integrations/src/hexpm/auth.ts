/**
 * Hex public API. Auth none. Never Authorization.
 */
import { HEXPM_AUTH } from "../../../core/src/catalog/hexpm.ts";

export { HEXPM_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertHexpmActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function hexpmAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function hexpmRequiresAuthorization(): boolean {
  return HEXPM_AUTH !== "none";
}
