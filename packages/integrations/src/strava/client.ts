/**
 * Strava API. Auth required oauth-refresh.
 * POST https://www.strava.com/oauth/token
 * GET https://www.strava.com/api/v3/athlete
 * GET https://www.strava.com/api/v3/athlete/activities
 * Missing token, client id, or client secret is fail_job before fetch.
 * Resource requests send Authorization Bearer of the access token.
 * Hostname www.strava.com. redirect: "error". 10s abort, 1 MiB cap.
 */
import {
  STRAVA_ACTIVITIES_URL,
  STRAVA_ATHLETE_URL,
  STRAVA_HOST,
  STRAVA_MAX_BYTES,
  STRAVA_REDIRECT,
  STRAVA_TIMEOUT_MS,
  STRAVA_TOKEN_PATH,
  STRAVA_TOKEN_URL,
  STRAVA_USER_AGENT,
} from "../../../core/src/catalog/strava.ts";
import {
  assertStravaCredentials,
  readStravaClientId,
  readStravaClientSecret,
  stravaAccessAuthorization,
} from "./auth.js";
import {
  parseStravaAccessToken,
  parseStravaActivities,
  parseStravaAthlete,
  type StravaDump,
  stravaTotalDistance,
} from "./payload.js";

export { STRAVA_MAX_BYTES, STRAVA_TIMEOUT_MS, STRAVA_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_PATHS = new Set([
  STRAVA_TOKEN_PATH,
  "/api/v3/athlete",
  "/api/v3/athlete/activities",
]);

export class StravaClientError extends Error {
  override readonly name = "StravaClientError";
  readonly outcome: "fail_job" | "fail_widget";
  readonly status?: number;

  constructor(
    outcome: "fail_job" | "fail_widget",
    message: string,
    status?: number,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.outcome = outcome;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type StravaFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type StravaRunContext = {
  token?: string | null;
  fetch?: StravaFetch;
  clientId?: string | null;
  clientSecret?: string | null;
};

const clients = new WeakMap<object, StravaClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new StravaClientError(
      "fail_widget",
      "strava: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedStravaUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new StravaClientError(
      "fail_widget",
      "strava invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new StravaClientError(
      "fail_widget",
      "strava https only — fail_widget",
    );
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new StravaClientError(
      "fail_widget",
      "strava url userinfo — fail_widget",
    );
  }
  if (parsed.hostname !== STRAVA_HOST || parsed.port !== "") {
    throw new StravaClientError(
      "fail_widget",
      "strava pinned host — fail_widget",
    );
  }
  if (
    !PINNED_PATHS.has(parsed.pathname) ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new StravaClientError(
      "fail_widget",
      "strava pinned path — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function classifyStravaHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedStravaClient(
  run: object,
  context: StravaRunContext = {},
): StravaClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new StravaClient(context);
  clients.set(run, created);
  return created;
}

export function createStravaClient(
  context: StravaRunContext = {},
): StravaClient {
  return new StravaClient(context);
}

export class StravaClient {
  private readonly fetchImpl: StravaFetch;
  private readonly refreshToken: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private accessToken: string | undefined;
  private readonly cache = new Map<string, Promise<unknown>>();

  constructor(context: StravaRunContext = {}) {
    const clientId = readStravaClientId(context.clientId);
    const clientSecret = readStravaClientSecret(context.clientSecret);
    try {
      assertStravaCredentials({
        token: context.token,
        clientId,
        clientSecret,
      });
    } catch (cause: unknown) {
      throw new StravaClientError(
        "fail_job",
        cause instanceof Error
          ? cause.message
          : "strava: missing token — fail_job",
        undefined,
        { cause },
      );
    }
    this.refreshToken = context.token?.trim() ?? "";
    this.clientId = clientId?.trim() ?? "";
    this.clientSecret = clientSecret?.trim() ?? "";
    this.fetchImpl = context.fetch ?? globalThis.fetch;
  }

  fetchDump(): Promise<StravaDump> {
    return this.loadDump();
  }

  private secrets(): readonly string[] {
    const values = [
      this.refreshToken,
      this.clientSecret,
      this.accessToken ?? "",
    ];
    return values.filter((value) => value !== "");
  }

  private redact(message: string): string {
    let out = message;
    for (const secret of this.secrets()) {
      if (secret !== "" && out.includes(secret)) {
        out = out.split(secret).join("[redacted]");
      }
    }
    return out;
  }

  private async loadDump(): Promise<StravaDump> {
    const accessToken = await this.refreshAccessToken();
    const athleteRaw = await this.requestJson(
      "GET",
      STRAVA_ATHLETE_URL,
      accessToken,
    );
    const athlete = parseStravaAthlete(athleteRaw);
    if (athlete == null) {
      throw new StravaClientError(
        "fail_widget",
        "strava empty athlete — fail_widget",
      );
    }
    const activitiesRaw = await this.requestJson(
      "GET",
      STRAVA_ACTIVITIES_URL,
      accessToken,
    );
    const activities = parseStravaActivities(activitiesRaw);
    if (activities == null) {
      throw new StravaClientError(
        "fail_widget",
        "strava activities failed — fail_widget",
      );
    }
    const totalDistance = stravaTotalDistance(activities);
    const dump: StravaDump = { athlete, activities };
    if (totalDistance !== undefined) {
      dump.totalDistance = totalDistance;
    }
    return dump;
  }

  private async refreshAccessToken(): Promise<string> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    assertPinnedStravaUrl(STRAVA_TOKEN_URL);
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: this.refreshToken,
    });
    const cacheKey = `POST ${STRAVA_TOKEN_URL}`;
    this.assertCacheOmitsSecrets(cacheKey);
    let response: Response;
    try {
      response = await this.fetchImpl(STRAVA_TOKEN_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": STRAVA_USER_AGENT,
        },
        body: body.toString(),
        redirect: STRAVA_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(STRAVA_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw this.transportError(cause, "fail_job");
    }
    if (classifyStravaHttp(response.status) !== "render") {
      await response.body?.cancel();
      const outcome = isFailWidgetStatus(response.status)
        ? "fail_widget"
        : "fail_job";
      throw new StravaClientError(
        outcome,
        `strava token HTTP ${response.status} — ${outcome}`,
        response.status,
      );
    }
    const raw = await readCappedBody(response);
    let access: string | null;
    try {
      access = parseStravaAccessToken(JSON.parse(raw) as unknown);
    } catch (cause: unknown) {
      throw new StravaClientError(
        "fail_job",
        "strava token response is not JSON — fail_job",
        response.status,
        { cause },
      );
    }
    if (access == null) {
      throw new StravaClientError(
        "fail_job",
        "strava token response missing access token — fail_job",
      );
    }
    this.accessToken = access;
    return access;
  }

  private requestJson(
    method: "GET",
    url: string,
    accessToken: string,
  ): Promise<unknown> {
    assertPinnedStravaUrl(url);
    const cacheKey = `${method} ${url}`;
    this.assertCacheOmitsSecrets(cacheKey);
    const hit = this.cache.get(cacheKey);
    if (hit !== undefined) {
      return hit as Promise<unknown>;
    }
    const pending = this.readJson(method, url, accessToken).catch(
      (error: unknown) => {
        this.cache.delete(cacheKey);
        throw error;
      },
    );
    this.cache.set(cacheKey, pending);
    return pending;
  }

  private assertCacheOmitsSecrets(cacheKey: string): void {
    for (const secret of this.secrets()) {
      if (secret !== "" && cacheKey.includes(secret)) {
        throw new StravaClientError(
          "fail_widget",
          "strava cache key must omit secrets — fail_widget",
        );
      }
    }
  }

  private async readJson(
    method: "GET",
    url: string,
    accessToken: string,
  ): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": STRAVA_USER_AGENT,
      ...stravaAccessAuthorization(accessToken),
    };
    if (headers.Authorization === `Bearer ${this.refreshToken}`) {
      throw new StravaClientError(
        "fail_widget",
        "strava must not send the refresh token — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        redirect: STRAVA_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(STRAVA_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw this.transportError(cause, "fail_widget");
    }
    if (classifyStravaHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new StravaClientError(
        "fail_widget",
        `strava HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new StravaClientError(
        "fail_widget",
        "strava invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }

  private transportError(
    cause: unknown,
    outcome: "fail_job" | "fail_widget",
  ): StravaClientError {
    if (cause instanceof StravaClientError) {
      return cause;
    }
    const message = this.redact(
      cause instanceof Error ? cause.message : "strava request failed",
    );
    if (isRedirectFetchError(cause)) {
      return new StravaClientError(
        outcome,
        `strava redirect — ${outcome}`,
        undefined,
        { cause },
      );
    }
    if (isTimeoutError(cause)) {
      return new StravaClientError(
        outcome,
        `strava timeout — ${outcome}`,
        undefined,
        { cause },
      );
    }
    return new StravaClientError(
      outcome,
      message.includes(outcome) ? message : `${message} — ${outcome}`,
      undefined,
      { cause },
    );
  }
}

function isFailWidgetStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 404 || status === 429;
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > STRAVA_MAX_BYTES) {
      await response.body?.cancel();
      throw new StravaClientError(
        "fail_widget",
        "strava body exceeds 1 MiB — fail_widget",
      );
    }
  }
  if (response.body == null) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let cancelled = false;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) {
        break;
      }
      total += next.value.byteLength;
      if (total > STRAVA_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new StravaClientError(
          "fail_widget",
          "strava body exceeds 1 MiB — fail_widget",
        );
      }
      chunks.push(next.value);
    }
  } finally {
    if (!cancelled) {
      reader.releaseLock();
    }
  }
  return new TextDecoder().decode(concatBytes(chunks, total));
}

function concatBytes(chunks: readonly Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function isRedirectFetchError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const cause =
    "cause" in error ? String((error as { cause?: unknown }).cause) : "";
  return `${error.message} ${cause}`.toLowerCase().includes("redirect");
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const name = error.name.toLowerCase();
  const message = error.message.toLowerCase();
  return (
    name === "timeouterror" ||
    name === "aborterror" ||
    message.includes("timeout") ||
    message.includes("aborted")
  );
}

export type { StravaDump };
