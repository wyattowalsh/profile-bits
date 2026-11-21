/**
 * ListenBrainz public API. Auth none. Never Authorization.
 */
import { LISTENBRAINZ_AUTH } from "../../../core/src/catalog/listenbrainz.ts";

export { LISTENBRAINZ_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertListenbrainzActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function listenbrainzAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function listenbrainzRequiresAuthorization(): boolean {
  return LISTENBRAINZ_AUTH !== "none";
}
