/**
 * OpenAlex public API. Auth none. Never Authorization.
 */
import { OPENALEX_AUTH } from "../../../core/src/catalog/openalex.ts";

export { OPENALEX_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertOpenalexActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`. */
export function openalexAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function openalexRequiresAuthorization(): boolean {
  return OPENALEX_AUTH !== "none";
}
