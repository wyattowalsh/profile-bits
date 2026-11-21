/**
 * Codewars API v1 is public. Auth none. Never Authorization.
 */
import { CODEWARS_AUTH } from "../../../core/src/catalog/codewars.ts";

export { CODEWARS_AUTH };

export function codewarsAuthorizationHeader(): Readonly<Record<string, never>> {
  return {};
}

export function codewarsRequiresAuthorization(): boolean {
  return CODEWARS_AUTH !== "none";
}
