/**
 * Last.fm API. Auth required. Query parameter is api_key.
 * Missing token is fail_job before any request. Never an Authorization header.
 */
import { LASTFM_AUTH } from "../../../core/src/catalog/lastfm.ts";
import {
  assertQueryKeyActionToken,
  decideQueryKeyToken,
} from "../query-key/index.js";

export { LASTFM_AUTH };

export function assertLastfmActionToken(
  token: string | undefined | null,
): void {
  const decision = decideQueryKeyToken({ token, packEnabled: true });
  if (decision === "fail_job") {
    assertQueryKeyActionToken(token);
  }
}

/** Query-key never emits Authorization. */
export function lastfmAuthorizationHeader(
  token: string | undefined | null,
): Readonly<Record<string, string>> {
  assertLastfmActionToken(token);
  return {};
}

export function lastfmRequiresAuthorization(): boolean {
  return true;
}
