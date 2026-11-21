/**
 * Codeforces public API. Auth none. Never Authorization.
 */
import { CODEFORCES_AUTH } from "../../../core/src/catalog/codeforces.ts";

export { CODEFORCES_AUTH };

export type CodeforcesToken = string;

/** Auth none: empty / missing tokens do not fail the job. */
export function assertCodeforcesActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function codeforcesAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function codeforcesRequiresAuthorization(): boolean {
  return CODEFORCES_AUTH !== "none";
}
