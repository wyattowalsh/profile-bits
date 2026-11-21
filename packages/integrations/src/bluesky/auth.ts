/**
 * Auth none. No Authorization header. Missing tokens are ignored.
 */
import type { AuthRequirement } from "@profile-bits/core";
import { isMissingToken } from "@profile-bits/core";

export const BLUESKY_AUTH = "none" as const satisfies AuthRequirement;

export type BlueskyToken = string;

export function isBlueskyTokenMissing(
  token: string | undefined | null,
): boolean {
  return isMissingToken(token);
}

/** Auth none: empty / missing tokens do not fail the job. */
export function assertBlueskyActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function blueskyAuthorizationHeader(
  _token: string | undefined | null,
): Readonly<Record<string, string>> {
  return {};
}

export function blueskyRequiresAuthorization(): boolean {
  return false;
}
