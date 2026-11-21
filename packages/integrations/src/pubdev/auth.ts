/**
 * pub.dev public API. Auth none. Never Authorization.
 */
import { PUBDEV_AUTH } from "../../../core/src/catalog/pubdev.ts";

export { PUBDEV_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertPubdevActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function pubdevAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function pubdevRequiresAuthorization(): boolean {
  return PUBDEV_AUTH !== "none";
}
