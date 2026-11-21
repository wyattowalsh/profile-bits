/**
 * DBLP public API. Auth none. Never Authorization.
 */
import { DBLP_AUTH } from "../../../core/src/catalog/dblp.ts";

export { DBLP_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertDblpActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function dblpAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function dblpRequiresAuthorization(): boolean {
  return DBLP_AUTH !== "none";
}
