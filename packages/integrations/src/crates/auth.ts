/**
 * crates.io API v1 is public. Auth none. Never Authorization.
 */
import { CRATES_AUTH } from "../../../core/src/catalog/crates.ts";

export { CRATES_AUTH };

export function cratesAuthorizationHeader(): Readonly<Record<string, never>> {
  return {};
}

export function cratesRequiresAuthorization(): boolean {
  return CRATES_AUTH !== "none";
}
