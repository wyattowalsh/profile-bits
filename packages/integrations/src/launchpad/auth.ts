/**
 * Launchpad public API. Auth none. Never Authorization.
 */
import { LAUNCHPAD_AUTH } from "../../../core/src/catalog/launchpad.ts";

export { LAUNCHPAD_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertLaunchpadActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function launchpadAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function launchpadRequiresAuthorization(): boolean {
  return LAUNCHPAD_AUTH !== "none";
}
