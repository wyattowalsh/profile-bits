/**
 * AtCoder public history API. Auth none. Never Authorization.
 */
import { ATCODER_AUTH } from "../../../core/src/catalog/atcoder.ts";

export { ATCODER_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertAtcoderActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`. */
export function atcoderAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function atcoderRequiresAuthorization(): boolean {
  return ATCODER_AUTH !== "none";
}
