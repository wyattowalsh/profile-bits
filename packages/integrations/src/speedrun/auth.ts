/**
 * Speedrun.com public API. Auth none. Never Authorization.
 */
import { SPEEDRUN_AUTH } from "../../../core/src/catalog/speedrun.ts";

export { SPEEDRUN_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertSpeedrunActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function speedrunAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function speedrunRequiresAuthorization(): boolean {
  return SPEEDRUN_AUTH !== "none";
}
