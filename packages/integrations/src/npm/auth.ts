/**
 * npm registry and downloads API. Auth none. No Authorization header.
 */
import type { AuthRequirement } from "@profile-bits/core";

export const NPM_AUTH = "none" as const satisfies AuthRequirement;

/** Auth none never emits Authorization. */
export function npmAuthorizationHeader(): Readonly<Record<string, string>> {
  return {};
}

export function npmRequiresAuthorization(): boolean {
  return false;
}
