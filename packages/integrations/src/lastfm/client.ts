/**
 * Last.fm API. Auth required query-key. The token is the api_key query
 * parameter. Never an Authorization header. Missing token is fail_job before fetch.
 * GET https://ws.audioscrobbler.com/2.0/
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget.
 */
import {
  LASTFM_ARTISTS_METHOD,
  LASTFM_HOST,
  LASTFM_MAX_BYTES,
  LASTFM_ORIGIN,
  LASTFM_PATH,
  LASTFM_RECENT_METHOD,
  LASTFM_REDIRECT,
  LASTFM_TIMEOUT_MS,
  LASTFM_USER_AGENT,
} from "../../../core/src/catalog/lastfm.ts";
import { assertLastfmActionToken, lastfmAuthorizationHeader } from "./auth.js";
import {
  type LastfmDump,
  parseLastfmArtists,
  parseLastfmRecent,
} from "./payload.js";

export { LASTFM_MAX_BYTES, LASTFM_TIMEOUT_MS, LASTFM_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const USER = /^[A-Za-z0-9_-]{2,15}$/;

export class LastfmClientError extends Error {
  override readonly name = "LastfmClientError";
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

export type LastfmFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type LastfmRunContext = {
  token?: string | null;
  fetch?: LastfmFetch;
};

const clients = new WeakMap<object, LastfmClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new LastfmClientError(
      "fail_widget",
      "lastfm: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeLastfmUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function lastfmMethodUrl(method: string, user: string): string {
  const url = new URL(LASTFM_PATH, LASTFM_ORIGIN);
  url.searchParams.set("method", method);
  url.searchParams.set("user", user);
  url.searchParams.set("format", "json");
  assertPinnedLastfmUrl(url.href);
  return url.href;
}

export function assertPinnedLastfmUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new LastfmClientError(
      "fail_widget",
      "lastfm invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== LASTFM_HOST) {
    throw new LastfmClientError(
      "fail_widget",
      "lastfm pinned host — fail_widget",
    );
  }
  if (parsed.pathname !== LASTFM_PATH || parsed.hash !== "") {
    throw new LastfmClientError(
      "fail_widget",
      "lastfm pinned path — fail_widget",
    );
  }
  if (parsed.searchParams.has("api_key")) {
    throw new LastfmClientError(
      "fail_widget",
      "lastfm cache url must omit api_key — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function classifyLastfmHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedLastfmClient(
  run: object,
  context: LastfmRunContext = {},
): LastfmClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new LastfmClient(context);
  clients.set(run, created);
  return created;
}

export function createLastfmClient(
  context: LastfmRunContext = {},
): LastfmClient {
  return new LastfmClient(context);
}

export class LastfmClient {
  private readonly fetchImpl: LastfmFetch;
  private readonly token: string;
  private readonly bodyCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<LastfmDump>>();

  constructor(context: LastfmRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    try {
      assertLastfmActionToken(context.token);
    } catch (cause: unknown) {
      throw new LastfmClientError(
        "fail_job",
        cause instanceof Error
          ? cause.message
          : "lastfm missing token — fail_job",
        undefined,
        { cause },
      );
    }
    this.token = context.token?.trim() ?? "";
  }

  fetchDump(user: string): Promise<LastfmDump> {
    const name = normalizeLastfmUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new LastfmClientError(
          "fail_widget",
          empty
            ? "lastfm empty user — fail_widget"
            : "lastfm invalid user — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(name);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(name).catch((error: unknown) => {
      this.dumpCache.delete(name);
      throw error;
    });
    this.dumpCache.set(name, pending);
    return pending;
  }

  private async loadDump(user: string): Promise<LastfmDump> {
    const recent = await this.requestJson(
      lastfmMethodUrl(LASTFM_RECENT_METHOD, user),
    );
    const scrobbleValues = parseLastfmRecent(recent);
    if (scrobbleValues == null) {
      throw new LastfmClientError(
        "fail_widget",
        "lastfm empty user — fail_widget",
      );
    }
    const artistsRaw = await this.requestJson(
      lastfmMethodUrl(LASTFM_ARTISTS_METHOD, user),
    );
    const artists = parseLastfmArtists(artistsRaw);
    if (artists == null) {
      throw new LastfmClientError(
        "fail_widget",
        "lastfm artists failed — fail_widget",
      );
    }
    return { user, scrobbleValues, artists };
  }

  private requestJson(bareUrl: string): Promise<unknown> {
    const parsed = assertPinnedLastfmUrl(bareUrl);
    const key = parsed.href;
    if (key.includes(this.token)) {
      throw new LastfmClientError(
        "fail_widget",
        "lastfm cache key must omit api_key — fail_widget",
      );
    }
    const hit = this.bodyCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.readJson(parsed).catch((error: unknown) => {
      this.bodyCache.delete(key);
      throw error;
    });
    this.bodyCache.set(key, pending);
    return pending;
  }

  private async readJson(bare: URL): Promise<unknown> {
    const header = lastfmAuthorizationHeader(this.token);
    if ("Authorization" in header) {
      throw new LastfmClientError(
        "fail_widget",
        "lastfm must not send Authorization — fail_widget",
      );
    }
    const url = new URL(bare.href);
    url.searchParams.set("api_key", this.token);
    assertNotRestLanguages(url.href);
    let response: Response;
    try {
      response = await this.fetchImpl(url.href, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": LASTFM_USER_AGENT,
          ...header,
        },
        redirect: LASTFM_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(LASTFM_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof LastfmClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new LastfmClientError(
          "fail_widget",
          "lastfm redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new LastfmClientError(
        "fail_widget",
        publicError(cause, this.token),
        undefined,
        { cause },
      );
    }
    if (classifyLastfmHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new LastfmClientError(
        "fail_widget",
        `lastfm HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new LastfmClientError(
        "fail_widget",
        "lastfm invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function publicError(cause: unknown, token: string): string {
  const message =
    cause instanceof Error ? cause.message : "lastfm request failed";
  return message.split(token).join("[redacted]");
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > LASTFM_MAX_BYTES) {
      await response.body?.cancel();
      throw new LastfmClientError(
        "fail_widget",
        "lastfm body exceeds 1 MiB — fail_widget",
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
      if (total > LASTFM_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new LastfmClientError(
          "fail_widget",
          "lastfm body exceeds 1 MiB — fail_widget",
        );
      }
      chunks.push(next.value);
    }
  } finally {
    if (!cancelled) {
      reader.releaseLock();
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(out);
}

function isRedirectFetchError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return `${error.message}`.toLowerCase().includes("redirect");
}
