/**
 * OSF public API. Auth none. Never Authorization.
 */
import { OSF_AUTH } from "../../../core/src/catalog/osf.ts";

export { OSF_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertOsfActionToken(_token: string | undefined | null): void {}

/** Auth none never emits Authorization. */
export function osfAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function osfRequiresAuthorization(): boolean {
  return OSF_AUTH !== "none";
}
