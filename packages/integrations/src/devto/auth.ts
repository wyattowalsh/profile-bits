/**
 * Auth none. No Authorization header. Missing tokens are ignored.
 */
import type { AuthRequirement } from "@profile-bits/core";
import { isMissingToken } from "@profile-bits/core";

export const DEVTO_AUTH = "none" as const satisfies AuthRequirement;

export type DevtoToken = string;

export function isDevtoTokenMissing(token: string | undefined | null): boolean {
  return isMissingToken(token);
}

/** Auth none: empty / missing tokens do not fail the job. */
export function assertDevtoActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function devtoAuthorizationHeader(
  _token: string | undefined | null,
): Readonly<Record<string, string>> {
  return {};
}

export function devtoRequiresAuthorization(): boolean {
  return false;
}
