import type { Capabilities, TokenClass } from "@profile-bits/core";
import { inferGithubTokenClass } from "@profile-bits/integrations";

export type PublishProbe = {
  tokenClass: TokenClass;
  capabilities: Capabilities;
};

export type PublishingCredentials = {
  token: string;
  tokenClass: TokenClass;
  canGist: boolean;
  /** An explicit override distinct from the known checkout token. */
  committerToken?: string;
};

export function selectPublishingCredentials(
  githubToken: string,
  committerToken: string | undefined,
  checkoutToken: string | undefined,
): PublishingCredentials {
  const explicit = committerToken?.trim();
  const checkout = checkoutToken?.trim();
  const token = explicit || checkout || githubToken.trim();
  const { tokenClass, capabilities } = publishProbeFromGithubToken(token);
  return {
    token,
    tokenClass,
    canGist: capabilities.canGist,
    ...(explicit && explicit !== checkout ? { committerToken: explicit } : {}),
  };
}

/**
 * Token-class publish probe. No HTTP, no `createGithubClient`, no `GET /user`.
 * `canGist` is true only for `user_pat`. Crawl flags stay false.
 */
export function publishProbeFromGithubToken(token: string): PublishProbe {
  const tokenClass = inferGithubTokenClass(token);
  return {
    tokenClass,
    capabilities: {
      canPrivate: false,
      canContributions: false,
      canGist: tokenClass === "user_pat",
    },
  };
}
