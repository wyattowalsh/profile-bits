/**
 * YouTube Data API. Auth required. Query parameter is key.
 * Missing token is fail_job before any request. Never an Authorization header.
 */
import { YOUTUBE_AUTH } from "../../../core/src/catalog/youtube.ts";
import {
  assertQueryKeyActionToken,
  decideQueryKeyToken,
} from "../query-key/index.js";

export { YOUTUBE_AUTH };

export function assertYoutubeActionToken(
  token: string | undefined | null,
): void {
  const decision = decideQueryKeyToken({ token, packEnabled: true });
  if (decision === "fail_job") {
    assertQueryKeyActionToken(token);
  }
}

/** Query-key never emits Authorization. */
export function youtubeAuthorizationHeader(
  token: string | undefined | null,
): Readonly<Record<string, string>> {
  assertYoutubeActionToken(token);
  return {};
}

export function youtubeRequiresAuthorization(): boolean {
  return true;
}
