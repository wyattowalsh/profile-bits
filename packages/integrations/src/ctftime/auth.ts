/**
 * CTFtime public API. Auth none. Never Authorization.
 */
import { CTFTIME_AUTH } from "../../../core/src/catalog/ctftime.ts";

export { CTFTIME_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertCtftimeActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`. */
export function ctftimeAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function ctftimeRequiresAuthorization(): boolean {
  return CTFTIME_AUTH !== "none";
}
