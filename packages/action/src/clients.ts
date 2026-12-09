import {
  CODING_API_DOMAIN_DEFAULT,
  isMissingToken,
  type RunLogSink,
} from "@profile-bits/core";
import {
  createGithubClient,
  createWakatimeClient,
  type GithubClient,
  type WakatimeClient,
} from "@profile-bits/integrations";
import { createLeetcodeClient } from "../../integrations/src/leetcode/client.ts";
import {
  createSpotifyClient,
  type SpotifyClient,
} from "../../integrations/src/spotify/client.ts";
import { createSteamClient } from "../../integrations/src/steam/client.ts";
import type { LoadedActionConfig } from "./load-config.ts";
import {
  type ProviderCredentials,
  resolveProviderCredentials,
} from "./provider-credentials.ts";

export type ActionClientFactories = {
  createGithubClient?: typeof createGithubClient;
  createWakatimeClient?: typeof createWakatimeClient;
  createSpotifyClient?: typeof createSpotifyClient;
  createLeetcodeClient?: typeof createLeetcodeClient;
  createSteamClient?: typeof createSteamClient;
};

export type CreateActionClientsOptions = ActionClientFactories & {
  logger?: RunLogSink;
  providerCredentials?: ProviderCredentials;
  signal?: AbortSignal | undefined;
};

export type ActionClients = {
  github?: GithubClient;
  wakatime?: WakatimeClient;
  spotify?: SpotifyClient;
  leetcode?: ReturnType<typeof createLeetcodeClient>;
  steam?: ReturnType<typeof createSteamClient>;
};

/**
 * At most one GitHub client and one WakaTime client per Action run.
 * Pack off or a missing WakaTime token leaves `wakatime` undefined — the
 * WakaTime constructor fail_jobs on a missing token, so this factory never
 * constructs in that case (engine owns `fail_job`). Production omits `fetch`
 * so WakaTime uses pinned HTTPS GET.
 */
export function createActionClients(
  loaded: LoadedActionConfig,
  factories: CreateActionClientsOptions = {},
): ActionClients {
  const createGithub = factories.createGithubClient ?? createGithubClient;
  const createWakatime = factories.createWakatimeClient ?? createWakatimeClient;
  const createSpotify = factories.createSpotifyClient ?? createSpotifyClient;
  const createLeetcode = factories.createLeetcodeClient ?? createLeetcodeClient;
  const createSteam = factories.createSteamClient ?? createSteamClient;
  const logger = factories.logger;
  const credentials =
    factories.providerCredentials ??
    resolveProviderCredentials(loaded.inputs, loaded.config.plugins);

  return {
    github: createGithubClientIfEnabled(
      loaded,
      createGithub,
      logger,
      factories.signal,
    ),
    wakatime: createWakatimeClientIfPackOn(loaded, createWakatime, logger),
    spotify:
      credentials.spotify === undefined
        ? undefined
        : createSpotify({
            ...credentials.spotify,
            ...(logger === undefined ? {} : { logger }),
          }),
    leetcode: createLeetcodeClientIfPackOn(
      loaded,
      createLeetcode,
      factories.signal,
    ),
    steam:
      credentials.steam === undefined
        ? undefined
        : createSteam({
            token: credentials.steam,
            ...(factories.signal === undefined
              ? {}
              : { signal: factories.signal }),
          }),
  };
}

function adaptRunLogSinkToGithubRateLimitLogger(logger: RunLogSink) {
  return {
    info(
      message: string,
      fields?: Readonly<{ cost: number; operation?: string }>,
    ): void {
      logger({
        v: 1,
        src: "profile-bits",
        kind: "call",
        pkg: "integrations",
        integration: "github",
        op: fields?.operation ?? message,
        outcome: "ok",
        ...(fields?.cost !== undefined ? { cost: fields.cost } : {}),
        message,
      });
    },
  };
}

function createGithubClientIfEnabled(
  loaded: LoadedActionConfig,
  createGithub: typeof createGithubClient,
  logger?: RunLogSink,
  signal?: AbortSignal,
): GithubClient | undefined {
  if (!hasEnabledGithubWidget(loaded)) {
    return undefined;
  }
  return createGithub({
    token: loaded.inputs.github_token,
    configuredUser: loaded.inputs.user ?? "",
    ...(signal === undefined ? {} : { signal }),
    ...(logger === undefined
      ? {}
      : {
          logger: adaptRunLogSinkToGithubRateLimitLogger(logger),
          runLog: logger,
        }),
  });
}

function createWakatimeClientIfPackOn(
  loaded: LoadedActionConfig,
  createWakatime: typeof createWakatimeClient,
  logger?: RunLogSink,
): WakatimeClient | undefined {
  if (loaded.config.plugins.wakatime === undefined) {
    return undefined;
  }
  const token = loaded.inputs.wakatime_token;
  if (typeof token !== "string" || isMissingToken(token)) {
    return undefined;
  }
  return createWakatime({
    token: token.trim(),
    apiDomain: wakatimeApiDomain(loaded),
    ...(logger === undefined ? {} : { logger }),
  });
}

function createLeetcodeClientIfPackOn(
  loaded: LoadedActionConfig,
  createLeetcode: typeof createLeetcodeClient,
  signal?: AbortSignal,
): ReturnType<typeof createLeetcodeClient> | undefined {
  if (loaded.config.plugins.leetcode === undefined) {
    return undefined;
  }
  return createLeetcode(signal === undefined ? {} : { signal });
}

function hasEnabledGithubWidget(loaded: LoadedActionConfig): boolean {
  const widgets = loaded.config.plugins.github?.widgets;
  return (
    widgets?.stats !== undefined ||
    widgets?.languages !== undefined ||
    widgets?.repo !== undefined ||
    widgets?.["top-repos"] !== undefined ||
    widgets?.contributions !== undefined
  );
}

function wakatimeApiDomain(loaded: LoadedActionConfig): string {
  return (
    loaded.config.plugins.wakatime?.widgets?.coding?.api_domain ??
    CODING_API_DOMAIN_DEFAULT
  );
}
