/**
 * Authenticated GitHub client: one identity probe per instance, then REST
 * crawl plus GraphQL `nodes(ids:)` language bytes (T112) for stats/languages.
 * Widget demo: probe only. Widget repo: probe + GET /repos/{owner}/{repo}.
 * Never unauthenticated (60/h/IP). Empty token fails before any HTTP. Never
 * REST `/languages`. Optional extra endpoints (pinned, public events) omit
 * without capability and MUST NOT invent `0`. FORBIDDEN: rewriting rest.ts;
 * implementing GraphQL inside this file. `logger` is GraphQL
 * RateLimitLogger; `runLog` is REST crawl RunLogSink.
 */

import {
  type Capabilities,
  decideActionToken,
  decideIncludePrivate,
  isMissingToken,
  type RunLogSink,
  type SkipFailOutcome,
  type TokenClass,
} from "@profile-bits/core";
import { GithubRequestCache } from "./cache.js";
import {
  type GithubProbeResult,
  mapGithubCapabilities,
} from "./capabilities.js";
import { fetchGithubExtraEndpoints } from "./extra.js";
import {
  fetchContributionCalendar,
  fetchRepositoryLanguages,
  GithubGraphqlError,
} from "./graphql.js";
import {
  emptyGithubCrawl,
  type GithubDumpPayload,
  type GithubRestCrawlResult,
} from "./payload.js";
import { classifyGithubRateLimit, type RateLimitLogger } from "./rate-limit.js";
import {
  crawlGithubRest,
  fetchGithubRepo,
  GITHUB_API_ORIGIN,
  GITHUB_API_VERSION,
  GithubRestError,
  type GithubRestFetch,
} from "./rest.js";

export type { GithubRestCrawlResult, GithubRestFetch };

export const GITHUB_PROBE_URL = `${GITHUB_API_ORIGIN}/user`;

export type CreateGithubClientInput = {
  token: string;
  configuredUser: string;
  /** Limit public previews to proven-public repository data. */
  publicOnly?: boolean;
  fetch?: GithubRestFetch;
  cache?: GithubRequestCache;
  logger?: RateLimitLogger;
  runLog?: RunLogSink;
};

export type GithubPayloadInput = {
  user: string;
  widget?: string;
  repo?: string;
  includePrivate: boolean;
  includeForks: boolean;
  includeArchived: boolean;
};

/** REST crawl plus GraphQL language bytes; calendar iff capable. */
export type GithubWidgetPayload = GithubDumpPayload;

export type GithubClient = {
  readonly tokenClass: TokenClass;
  readonly capabilities: Capabilities;
  probeCapabilities: (user?: string) => Promise<Capabilities>;
  loadPayload: (input: GithubPayloadInput) => Promise<GithubWidgetPayload>;
  fetchPayload: (input: GithubPayloadInput) => Promise<GithubWidgetPayload>;
};

export class GithubClientError extends Error {
  override readonly name = "GithubClientError";
  readonly outcome: SkipFailOutcome;
  readonly status?: number;

  constructor(
    outcome: SkipFailOutcome,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(
      message,
      options?.cause === undefined ? undefined : { cause: options.cause },
    );
    this.outcome = outcome;
    this.status = options?.status;
  }
}

const NOOP_RATE_LIMIT_LOGGER: RateLimitLogger = {
  info() {},
};

/**
 * One client per Action / playground request. Probe is capability-only
 * (`GET /user`). Payload is T111d `crawlGithubRest` plus T112 GraphQL
 * `nodes(ids:)` language bytes through the run cache, except demo (probe
 * only) and repo (`fetchGithubRepo`).
 */
export function createGithubClient(
  input: CreateGithubClientInput | string,
): GithubClient {
  const options: CreateGithubClientInput =
    typeof input === "string" ? { token: input, configuredUser: "" } : input;
  const rawToken = options.token;
  if (isMissingToken(rawToken) || decideActionToken(rawToken) === "fail_job") {
    throw new GithubClientError(
      "fail_job",
      "github_token is missing; refusing unauthenticated GitHub",
    );
  }

  const token = rawToken.trim();
  const configuredUser = options.configuredUser;
  const publicOnly = options.publicOnly === true;
  const fetchImpl = options.fetch ?? fetch;
  const cache = options.cache ?? new GithubRequestCache();
  const logger = options.logger ?? NOOP_RATE_LIMIT_LOGGER;
  const runLog = options.runLog;
  let tokenClass = inferGithubTokenClass(token);
  // Probe has not run yet: never invent matching "_"/"_" logins so a
  // ghp_/github_pat_ looks like canPrivate for every requested user.
  let capabilities: Capabilities = {
    canPrivate: false,
    canContributions: false,
    canGist: tokenClass === "user_pat",
  };
  let probe: Promise<GithubProbeResult> | undefined;

  const client: GithubClient = {
    get tokenClass() {
      return tokenClass;
    },
    get capabilities() {
      return capabilities;
    },
    probeCapabilities,
    loadPayload,
    fetchPayload: loadPayload,
  };
  return client;

  async function probeCapabilities(
    user = configuredUser,
  ): Promise<Capabilities> {
    const identity = await ensureProbe();
    tokenClass = inferGithubTokenClass(token, identity);
    capabilities = mapGithubCapabilities({
      probe: identity,
      configuredUser: resolveLogin(user, configuredUser),
      tokenClass,
    });
    return capabilities;
  }

  async function loadPayload(
    payloadInput: GithubPayloadInput,
  ): Promise<GithubWidgetPayload> {
    const login = resolveLogin(payloadInput.user, configuredUser);
    const runCapabilities = publicOnly
      ? undefined
      : await probeCapabilities(login);

    if (payloadInput.widget === "demo") {
      return { ...emptyGithubCrawl(login), languages: [] };
    }

    if (payloadInput.widget === "repo") {
      try {
        const repository = await fetchGithubRepo({
          repo: payloadInput.repo ?? "",
          token,
          cache,
          publicOnly,
          fetchImpl,
          logger: runLog,
        });
        return {
          ...emptyGithubCrawl(login),
          languages: [],
          repository,
        };
      } catch (error) {
        throw wrapGithubDataError(
          error,
          "GitHub crawl failed before a classified response",
        );
      }
    }

    const includePrivate = !publicOnly && payloadInput.includePrivate;
    const canPrivate = runCapabilities?.canPrivate === true;
    if (
      decideIncludePrivate({ includePrivate, canPrivate }) === "fail_widget"
    ) {
      throw new GithubClientError(
        "fail_widget",
        "include_private requires canPrivate; refusing a silent public crawl",
      );
    }

    try {
      const crawl = await crawlGithubRest({
        login,
        token,
        cache,
        publicOnly,
        includePrivate,
        canPrivate,
        includeForks: payloadInput.includeForks,
        includeArchived: payloadInput.includeArchived,
        fetchImpl,
        logger: runLog,
      });
      const [languages, calendar, extra] = await Promise.all([
        fetchRepositoryLanguages({
          repositoryIds: crawl.repositoryIds,
          token,
          cache,
          publicOnly,
          fetchImpl,
          logger,
        }),
        fetchContributionCalendar({
          login,
          token,
          cache,
          canContributions: runCapabilities?.canContributions === true,
          fetchImpl,
          logger,
        }),
        publicOnly
          ? {}
          : fetchGithubExtraEndpoints({
              login,
              token,
              cache,
              fetchImpl,
              logger,
            }),
      ]);
      return calendar === undefined
        ? { ...crawl, languages, ...extra }
        : {
            ...crawl,
            languages,
            contributions: calendar.totalContributions,
            calendar,
            ...extra,
          };
    } catch (error) {
      throw wrapGithubDataError(
        error,
        "GitHub crawl failed before a classified response",
      );
    }
  }

  function ensureProbe(): Promise<GithubProbeResult> {
    probe ??= cache.rest(
      { method: "GET", url: GITHUB_PROBE_URL, params: {} },
      () => fetchIdentityProbe({ token, fetchImpl }),
    );
    return probe;
  }
}

export function inferGithubTokenClass(
  token: string,
  probe?: { login?: string; type?: string },
): TokenClass {
  const trimmed = token.trim();
  if (
    trimmed.startsWith("ghp_") ||
    trimmed.startsWith("github_pat_") ||
    trimmed.startsWith("gho_")
  ) {
    return "user_pat";
  }
  if (trimmed.startsWith("ghu_") || trimmed.startsWith("ghy_")) {
    return "github_app_install";
  }
  if (isBotIdentity(probe)) {
    return "github_app_install";
  }
  if (trimmed.startsWith("ghs_")) {
    return "actions_installation";
  }
  if (probe?.type?.toLowerCase() === "user") {
    return "user_pat";
  }
  return "actions_installation";
}

function isBotIdentity(probe?: { login?: string; type?: string }): boolean {
  if (probe == null) {
    return false;
  }
  if (probe.type?.toLowerCase() === "bot") {
    return true;
  }
  return (probe.login ?? "").toLowerCase().endsWith("[bot]");
}

function resolveLogin(payloadUser: string, configuredUser: string): string {
  const fromPayload = payloadUser.trim();
  if (fromPayload !== "") {
    return fromPayload;
  }
  return configuredUser.trim();
}

async function fetchIdentityProbe(input: {
  token: string;
  fetchImpl: GithubRestFetch;
}): Promise<GithubProbeResult> {
  const url = new URL(GITHUB_PROBE_URL);
  let response: Response;
  try {
    response = await input.fetchImpl(url, {
      method: "GET",
      redirect: "error",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${input.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "profile-bits",
      },
    });
  } catch (error) {
    if (
      error instanceof GithubClientError ||
      error instanceof GithubRestError
    ) {
      throw error;
    }
    throw new GithubClientError(
      "fail_run",
      "GitHub identity probe failed before a response",
      { cause: error },
    );
  }

  const body = await readJson(response);
  const outcome = classifyGithubRateLimit({
    status: response.status,
    body,
    headers: headersRecord(response.headers),
  });
  if (outcome !== "render") {
    throw new GithubClientError(
      outcome,
      `GitHub identity probe ${response.status}`,
      { status: response.status },
    );
  }

  const parsed = parseProbe(body);
  if (parsed == null) {
    throw new GithubClientError(
      "fail_run",
      "GitHub identity probe response was invalid",
      { status: 200 },
    );
  }
  return parsed;
}

function parseProbe(
  value: unknown,
): (GithubProbeResult & { type: string }) | null {
  const record = asRecord(value);
  if (
    record == null ||
    typeof record.login !== "string" ||
    record.login === ""
  ) {
    return null;
  }
  return {
    login: record.login,
    type: typeof record.type === "string" ? record.type : "",
  };
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim() === "") {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text };
  }
}

function headersRecord(headers: Headers): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

function wrapGithubDataError(
  error: unknown,
  fallback: string,
): GithubClientError {
  if (error instanceof GithubClientError) {
    return error;
  }
  if (error instanceof GithubGraphqlError || error instanceof GithubRestError) {
    return new GithubClientError(error.outcome, error.message, {
      status: error.status,
      cause: error,
    });
  }
  return new GithubClientError("fail_run", fallback, { cause: error });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value != null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}
