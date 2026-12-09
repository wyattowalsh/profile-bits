/**
 * Shared Spotify client for one Action / playground / generate run.
 * oauth-refresh: refresh token + named env client credentials → Bearer access.
 * REST cache key: (method, url, params, auth "bearer") — never the secret.
 * Never REST /languages. Never log the refresh token.
 */
import {
  type RunLogSink,
  redactSecrets,
  type SkipFailOutcome,
} from "@profile-bits/core";
import { readBoundedBytes } from "../transport.js";
import {
  assertSpotifyActionToken,
  assertSpotifyClientCredentials,
  readSpotifyClientId,
  readSpotifyClientSecret,
  SPOTIFY_API_ORIGIN,
  SPOTIFY_TOKEN_URL,
  spotifyAuthorizationHeader,
  spotifyClientBasicAuthorization,
  spotifyRequiresAuthorization,
  spotifySecrets,
  spotifyTokenRequestBody,
} from "./auth.js";
import { SpotifyRequestCache, spotifyRestCacheKey } from "./cache.js";
import type { SpotifyInputs } from "./inputs.js";
import {
  parseSpotifyDump,
  parseSpotifyTokenResponse,
  type SpotifyDump,
} from "./payload.js";
import { SPOTIFY_SCOPES } from "./scopes.js";

export type SpotifyFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CreateSpotifyClientInput = {
  token: string;
  clientId?: string;
  clientSecret?: string;
  fetch?: SpotifyFetch;
  cache?: SpotifyRequestCache;
  logger?: RunLogSink;
  inputs?: SpotifyInputs;
};

export type SpotifyRunContext = CreateSpotifyClientInput;

export type SpotifyClientErrorCode =
  | "missing_token"
  | "missing_credentials"
  | "invalid_response"
  | "http_unauthorized"
  | "http_forbidden"
  | "http_rate_limited"
  | "http_not_found"
  | "http_bad_request"
  | "http_server"
  | "http_unclassified";

export class SpotifyClientError extends Error {
  override readonly name = "SpotifyClientError";
  readonly outcome: SkipFailOutcome;
  readonly status?: number;
  readonly code: SpotifyClientErrorCode;

  constructor(
    outcome: SkipFailOutcome,
    message: string,
    options: {
      status?: number;
      code?: SpotifyClientErrorCode;
      secrets?: readonly string[];
    } = {},
  ) {
    super(redactSecrets(message, options.secrets ?? []));
    this.outcome = outcome;
    if (options.status !== undefined) {
      this.status = options.status;
    }
    this.code =
      options.code ?? defaultSpotifyClientErrorCode(outcome, options.status);
  }
}

function defaultSpotifyClientErrorCode(
  outcome: SkipFailOutcome,
  status: number | undefined,
): SpotifyClientErrorCode {
  if (status === 401) {
    return "http_unauthorized";
  }
  if (status === 403) {
    return "http_forbidden";
  }
  if (status === 429) {
    return "http_rate_limited";
  }
  if (status === 404) {
    return "http_not_found";
  }
  if (status === 400) {
    return "http_bad_request";
  }
  if (status != null && status >= 500 && status <= 599) {
    return "http_server";
  }
  if (outcome === "fail_job") {
    return "missing_token";
  }
  return "http_unclassified";
}

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
export const SPOTIFY_TIMEOUT_MS = 10_000;
const SPOTIFY_MAX_BYTES = 1_048_576;
export const SPOTIFY_CURRENTLY_PLAYING_URL = `${SPOTIFY_API_ORIGIN}/v1/me/player/currently-playing`;
export const SPOTIFY_RECENTLY_PLAYED_URL = `${SPOTIFY_API_ORIGIN}/v1/me/player/recently-played`;
export const SPOTIFY_TOP_TRACKS_URL = `${SPOTIFY_API_ORIGIN}/v1/me/top/tracks`;
export const SPOTIFY_TOP_TRACKS_LIMIT = "50";
export const SPOTIFY_RECENTLY_PLAYED_LIMIT = "50";

const clients = new WeakMap<object, SpotifyClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new Error(
      "spotify: REST /languages is forbidden; use GraphQL nodes(ids:) batches of 100",
    );
  }
}

export function getSharedSpotifyClient(
  run: object,
  context: SpotifyRunContext,
): SpotifyClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = createSpotifyClient(context);
  clients.set(run, created);
  return created;
}

export type SpotifyClient = {
  fetchDump: (request?: SpotifyDumpRequest) => Promise<SpotifyDump>;
};

export type SpotifyDumpRequest = {
  widget?: "now-playing" | "top";
  signal?: AbortSignal | undefined;
};

export function createSpotifyClient(
  input: CreateSpotifyClientInput,
): SpotifyClient {
  return new SpotifyClientImpl(input);
}

class SpotifyClientImpl implements SpotifyClient {
  readonly scopes = SPOTIFY_SCOPES;
  private readonly refreshToken: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly fetchImpl: SpotifyFetch;
  private readonly cache: SpotifyRequestCache;
  private accessToken: string | undefined;
  private grantedScopes: readonly string[] | undefined;
  private refreshPending: Promise<string> | undefined;

  constructor(input: CreateSpotifyClientInput) {
    if (spotifyRequiresAuthorization()) {
      assertSpotifyActionToken(input.token);
    }
    const clientId = readSpotifyClientId(input.clientId);
    const clientSecret = readSpotifyClientSecret(input.clientSecret);
    assertSpotifyClientCredentials(clientId, clientSecret);
    this.refreshToken = input.token.trim();
    this.clientId = clientId?.trim() ?? "";
    this.clientSecret = clientSecret?.trim() ?? "";
    this.fetchImpl = input.fetch ?? fetch;
    this.cache = input.cache ?? new SpotifyRequestCache();
    void input.logger;
  }

  async fetchDump({
    widget,
    signal,
  }: SpotifyDumpRequest = {}): Promise<SpotifyDump> {
    signal?.throwIfAborted();
    if (widget === "top") {
      return {
        currently_playing: null,
        recently_played: null,
        top_tracks: await this.getTopTracks(signal),
      };
    }
    const currentlyPlaying = await this.getJson(
      SPOTIFY_CURRENTLY_PLAYING_URL,
      {},
      signal,
    );
    if (widget === "now-playing") {
      return {
        currently_playing: currentlyPlaying,
        recently_played: hasCurrentTrack(currentlyPlaying)
          ? null
          : await this.getOptionalRecent(signal),
        top_tracks: null,
      };
    }
    const recentlyPlayed = await this.getRecent(signal);
    const topTracks = await this.getTopTracks(signal);
    return parseSpotifyDump({
      currently_playing: currentlyPlaying,
      recently_played: recentlyPlayed,
      top_tracks: topTracks,
    });
  }

  private getRecent(signal?: AbortSignal): Promise<unknown> {
    return this.getJson(
      SPOTIFY_RECENTLY_PLAYED_URL,
      { limit: SPOTIFY_RECENTLY_PLAYED_LIMIT },
      signal,
    );
  }

  private async getOptionalRecent(signal?: AbortSignal): Promise<unknown> {
    if (this.grantedScopes?.includes("user-read-recently-played") === false) {
      return null;
    }
    try {
      return await this.getRecent(signal);
    } catch (error) {
      if (error instanceof SpotifyClientError && error.status === 403) {
        return null;
      }
      throw error;
    }
  }

  private getTopTracks(signal?: AbortSignal): Promise<unknown> {
    return this.getJson(
      SPOTIFY_TOP_TRACKS_URL,
      { limit: SPOTIFY_TOP_TRACKS_LIMIT },
      signal,
    );
  }

  private secrets(accessToken?: string): readonly string[] {
    return spotifySecrets({
      refreshToken: this.refreshToken,
      accessToken: accessToken ?? this.accessToken,
      clientSecret: this.clientSecret,
    });
  }

  private redact(message: string, accessToken?: string): string {
    return redactSecrets(message, this.secrets(accessToken));
  }

  private fail(
    outcome: SkipFailOutcome,
    message: string,
    options: {
      status?: number;
      code?: SpotifyClientErrorCode;
      accessToken?: string;
    } = {},
  ): never {
    throw new SpotifyClientError(
      outcome,
      this.redact(message, options.accessToken),
      {
        status: options.status,
        code: options.code,
        secrets: this.secrets(options.accessToken),
      },
    );
  }

  private async refreshAccessToken(signal?: AbortSignal): Promise<string> {
    signal?.throwIfAborted();
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    this.refreshPending ??= this.exchangeAccessToken(signal).finally(() => {
      this.refreshPending = undefined;
    });
    return this.refreshPending;
  }

  private async exchangeAccessToken(
    parentSignal?: AbortSignal,
  ): Promise<string> {
    const signal = requestSignal(parentSignal);
    const body = spotifyTokenRequestBody(this.refreshToken);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      ...spotifyClientBasicAuthorization(this.clientId, this.clientSecret),
    };
    let response: Response;
    try {
      response = await this.fetchImpl(SPOTIFY_TOKEN_URL, {
        method: "POST",
        redirect: "error",
        headers,
        body,
        signal,
      });
    } catch (error) {
      parentSignal?.throwIfAborted();
      this.fail(
        "fail_job",
        error instanceof Error
          ? error.message
          : "spotify token transport failed",
        { code: "http_unclassified" },
      );
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      this.fail("fail_job", `spotify token HTTP ${String(response.status)}`, {
        status: response.status,
        code:
          response.status === 401 || response.status === 400
            ? "http_unauthorized"
            : undefined,
      });
    }
    let parsed: ReturnType<typeof parseSpotifyTokenResponse>;
    try {
      parsed = parseSpotifyTokenResponse(await readJson(response, signal));
    } catch {
      parentSignal?.throwIfAborted();
      this.fail("fail_job", "spotify token response is invalid or too large", {
        code: "invalid_response",
      });
    }
    this.accessToken = parsed.access_token;
    this.grantedScopes = parsed.scope?.split(/\s+/);
    return this.accessToken;
  }

  private getJson(
    url: string,
    params: Readonly<Record<string, string>>,
    signal?: AbortSignal,
  ): Promise<unknown> {
    signal?.throwIfAborted();
    assertNotRestLanguages(url);
    const target = withSearchParams(url, params);
    assertNotRestLanguages(target);
    return this.cache.rest({ method: "GET", url: target, params }, () =>
      this.sendUncached(target, signal),
    );
  }

  private async sendUncached(
    url: string,
    parentSignal?: AbortSignal,
  ): Promise<unknown> {
    const accessToken = await this.refreshAccessToken(parentSignal);
    const signal = requestSignal(parentSignal);
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...spotifyAuthorizationHeader(accessToken),
    };
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        redirect: "error",
        headers,
        signal,
      });
    } catch (error) {
      parentSignal?.throwIfAborted();
      this.fail(
        "fail_widget",
        error instanceof Error ? error.message : "spotify transport failed",
        { accessToken, code: "http_unclassified" },
      );
    }
    if (response.status === 204) {
      return null;
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      this.fail(
        "fail_widget",
        `spotify HTTP ${String(response.status)} GET ${url}`,
        {
          status: response.status,
          accessToken,
        },
      );
    }
    try {
      return await readJson(response, signal);
    } catch {
      parentSignal?.throwIfAborted();
      this.fail(
        "fail_widget",
        "spotify resource response is invalid or too large",
        {
          accessToken,
          code: "invalid_response",
        },
      );
    }
  }
}

function requestSignal(parentSignal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(SPOTIFY_TIMEOUT_MS);
  return parentSignal === undefined
    ? timeout
    : AbortSignal.any([parentSignal, timeout]);
}

async function readJson(
  response: Response,
  signal: AbortSignal,
): Promise<unknown> {
  const bytes = await readBoundedBytes(response, SPOTIFY_MAX_BYTES, signal);
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

function hasCurrentTrack(payload: unknown): boolean {
  if (payload === null || typeof payload !== "object" || !("item" in payload)) {
    return false;
  }
  const item = payload.item;
  return (
    item !== null &&
    typeof item === "object" &&
    "name" in item &&
    typeof item.name === "string" &&
    item.name.trim() !== ""
  );
}

function withSearchParams(
  url: string,
  params: Readonly<Record<string, string>>,
): string {
  const keys = Object.keys(params);
  if (keys.length === 0) {
    return url;
  }
  const encoded = keys
    .sort()
    .map(
      (key) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(params[key] ?? "")}`,
    )
    .join("&");
  return url.includes("?") ? `${url}&${encoded}` : `${url}?${encoded}`;
}

export { spotifyRestCacheKey };
