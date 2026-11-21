/**
 * OpenDota public API. Auth none. Never Authorization.
 */
import { OPENDOTA_AUTH } from "../../../core/src/catalog/opendota.ts";

export { OPENDOTA_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertOpendotaActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function opendotaAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function opendotaRequiresAuthorization(): boolean {
  return OPENDOTA_AUTH !== "none";
}
