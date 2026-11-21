/**
 * Mastodon public API. Auth none. Never Authorization.
 */
import { MASTODON_AUTH } from "../../../core/src/catalog/mastodon.ts";

export { MASTODON_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertMastodonActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function mastodonAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function mastodonRequiresAuthorization(): boolean {
  return MASTODON_AUTH !== "none";
}
