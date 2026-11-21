/**
 * Lemmy public API. Auth none. Never Authorization.
 */
import { LEMMY_AUTH } from "../../../core/src/catalog/lemmy.ts";

export { LEMMY_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertLemmyActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function lemmyAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function lemmyRequiresAuthorization(): boolean {
  return LEMMY_AUTH !== "none";
}
