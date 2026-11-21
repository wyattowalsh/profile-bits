/**
 * MusicBrainz public API. Auth none. Never Authorization.
 */
import { MUSICBRAINZ_AUTH } from "../../../core/src/catalog/musicbrainz.ts";

export { MUSICBRAINZ_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertMusicbrainzActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function musicbrainzAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function musicbrainzRequiresAuthorization(): boolean {
  return MUSICBRAINZ_AUTH !== "none";
}
