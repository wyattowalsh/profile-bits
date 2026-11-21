/**
 * ORCID public API. Auth none. Never Authorization.
 */
import { ORCID_AUTH } from "../../../core/src/catalog/orcid.ts";

export { ORCID_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertOrcidActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function orcidAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function orcidRequiresAuthorization(): boolean {
  return ORCID_AUTH !== "none";
}
