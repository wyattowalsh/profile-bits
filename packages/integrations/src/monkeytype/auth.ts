/**
 * Monkeytype public API. Auth none. Never Authorization.
 */
import { MONKEYTYPE_AUTH } from "../../../core/src/catalog/monkeytype.ts";

export { MONKEYTYPE_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertMonkeytypeActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function monkeytypeAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function monkeytypeRequiresAuthorization(): boolean {
  return MONKEYTYPE_AUTH !== "none";
}
