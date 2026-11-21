/**
 * AniList public GraphQL. Auth none. Never Authorization.
 */
import { ANILIST_AUTH } from "../../../core/src/catalog/anilist.ts";

export { ANILIST_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertAnilistActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function anilistAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function anilistRequiresAuthorization(): boolean {
  return ANILIST_AUTH !== "none";
}
