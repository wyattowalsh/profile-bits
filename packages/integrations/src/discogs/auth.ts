/**
 * Discogs query-key. The token is a query parameter named `token`.
 * Never an Authorization header. Missing token fails the job.
 */
import { DISCOGS_AUTH } from "../../../core/src/catalog/discogs.ts";
import {
  assertQueryKeyActionToken,
  QUERY_KEY_CACHE_AUTH,
  queryKeyAuthorizationHeader,
  queryKeySecrets,
} from "../query-key/index.js";

export { DISCOGS_AUTH, QUERY_KEY_CACHE_AUTH };

export const DISCOGS_TOKEN_QUERY = "token" as const;

/** Pack-on missing token fails the job before any request. */
export function assertDiscogsActionToken(
  token: string | undefined | null,
): void {
  assertQueryKeyActionToken(token);
}

/** Query-key never emits Authorization. */
export function discogsAuthorizationHeader(
  token: string | undefined | null,
): Readonly<Record<string, string>> {
  return queryKeyAuthorizationHeader(token);
}

export function discogsSecrets(
  token: string | undefined | null,
): readonly string[] {
  return queryKeySecrets(token);
}
