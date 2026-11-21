/**
 * Kitsu public API. Auth none. Never Authorization.
 */
import { KITSU_AUTH } from "../../../core/src/catalog/kitsu.ts";

export { KITSU_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertKitsuActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function kitsuAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function kitsuRequiresAuthorization(): boolean {
  return KITSU_AUTH !== "none";
}
