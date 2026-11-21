/**
 * Bitbucket public API. Auth none. Never Authorization.
 */
import { BITBUCKET_AUTH } from "../../../core/src/catalog/bitbucket.ts";

export { BITBUCKET_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertBitbucketActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function bitbucketAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function bitbucketRequiresAuthorization(): boolean {
  return BITBUCKET_AUTH !== "none";
}
