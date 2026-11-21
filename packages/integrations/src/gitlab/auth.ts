/**
 * GitLab API. Auth optional. A missing token still fetches.
 * A present token is sent as PRIVATE-TOKEN. Never Authorization Bearer.
 */
import { isMissingToken } from "@profile-bits/core";
import { GITLAB_AUTH } from "../../../core/src/catalog/gitlab.ts";

export { GITLAB_AUTH };

export function gitlabTokenPresent(token: string | undefined | null): boolean {
  return !isMissingToken(token);
}

/** Optional auth never fails the job for a missing token. */
export function assertGitlabActionToken(
  _token: string | undefined | null,
): void {}

export function gitlabPrivateTokenHeader(
  token: string | undefined | null,
): Readonly<Record<string, string>> {
  if (!gitlabTokenPresent(token)) {
    return {};
  }
  return { "PRIVATE-TOKEN": token?.trim() ?? "" };
}
