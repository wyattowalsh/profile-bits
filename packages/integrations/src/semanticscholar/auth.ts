/**
 * Semantic Scholar public API. Auth none. Never Authorization.
 */
import { SEMANTICSCHOLAR_AUTH } from "../../../core/src/catalog/semanticscholar.ts";

export { SEMANTICSCHOLAR_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertSemanticscholarActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function semanticscholarAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function semanticscholarRequiresAuthorization(): boolean {
  return SEMANTICSCHOLAR_AUTH !== "none";
}
