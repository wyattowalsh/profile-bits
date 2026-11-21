/**
 * Scheme none. No Authorization. Assert is a no-op.
 */
import type { AuthRequirement } from "@profile-bits/core";
import { isMissingToken } from "@profile-bits/core";

export const REDDIT_AUTH = "none" as const satisfies AuthRequirement;

export function isRedditTokenMissing(
  token: string | undefined | null,
): boolean {
  return isMissingToken(token);
}

/** Auth none: there is no reddit token Action input. */
export function assertRedditActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function redditAuthorizationHeader(
  _token: string | undefined | null,
): Readonly<Record<string, string>> {
  return {};
}

export function redditRequiresAuthorization(): boolean {
  return false;
}
