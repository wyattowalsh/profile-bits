/**
 * Lobsters public JSON. Auth none. Never Authorization.
 */
import { LOBSTERS_AUTH } from "../../../core/src/catalog/lobsters.ts";

export { LOBSTERS_AUTH };

export function lobstersAuthorizationHeader(): Readonly<Record<string, never>> {
  return {};
}

export function lobstersRequiresAuthorization(): boolean {
  return LOBSTERS_AUTH !== "none";
}
