/**
 * Discogs API. Auth required, scheme query-key.
 * The token is a function argument and the `token` query parameter.
 * GET https://api.discogs.com/users/{id}
 * GET https://api.discogs.com/users/{id}/collection/folders/0/releases
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * A missing token is fail_job before the request.
 * 401/403/404/429 and an empty identity are fail_widget.
 */

import {
  DISCOGS_ACCEPT,
  DISCOGS_MAX_BYTES,
  DISCOGS_ORIGIN,
  DISCOGS_REDIRECT,
  DISCOGS_TIMEOUT_MS,
  DISCOGS_TOKEN_PARAM,
  DISCOGS_USER_AGENT,
} from "../../../core/src/catalog/discogs.ts";
import {
  assertDiscogsActionToken,
  discogsAuthorizationHeader,
  discogsSecrets,
  QUERY_KEY_CACHE_AUTH,
} from "./auth.js";
import {
  type DiscogsDump,
  parseDiscogsCollection,
  parseDiscogsProfile,
} from "./payload.js";
import { DISCOGS_ID, normalizeDiscogsId } from "./user.js";

export { DISCOGS_MAX_BYTES, DISCOGS_TIMEOUT_MS, DISCOGS_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(DISCOGS_ORIGIN).hostname;
const PROFILE_PATH = /^\/users\/([A-Za-z0-9_-]{1,64})$/;
const COLLECTION_PATH =
  /^\/users\/([A-Za-z0-9_-]{1,64})\/collection\/folders\/0\/releases$/;

export class DiscogsClientError extends Error {
  override readonly name = "DiscogsClientError";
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

export type DiscogsFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type DiscogsRunContext = {
  token?: string | null;
  fetch?: DiscogsFetch;
};

const clients = new WeakMap<object, DiscogsClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedDiscogsUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs https only — fail_widget",
    );
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs url userinfo — fail_widget",
    );
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs pinned host — fail_widget",
    );
  }
  if (parsed.hash !== "") {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs pinned url — fail_widget",
    );
  }
  if (parsed.searchParams.has(DISCOGS_TOKEN_PARAM)) {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs token must be applied at send time — fail_widget",
    );
  }
  const profile = PROFILE_PATH.exec(parsed.pathname);
  const collection = COLLECTION_PATH.exec(parsed.pathname);
  const id = profile?.[1] ?? collection?.[1];
  if (id === undefined || !DISCOGS_ID.test(id)) {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs pinned path — fail_widget",
    );
  }
  const keys = [...parsed.searchParams.keys()];
  if (profile != null) {
    if (keys.length !== 0) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs pinned query — fail_widget",
      );
    }
  } else if (
    keys.length !== 1 ||
    keys[0] !== "per_page" ||
    parsed.searchParams.get("per_page") !== "10"
  ) {
    throw new DiscogsClientError(
      "fail_widget",
      "discogs pinned query — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function discogsProfileUrl(id: string): string {
  const url = new URL(`/users/${id}`, DISCOGS_ORIGIN);
  assertPinnedDiscogsUrl(url.href);
  return url.href;
}

export function discogsCollectionUrl(id: string): string {
  const url = new URL(
    `/users/${id}/collection/folders/0/releases`,
    DISCOGS_ORIGIN,
  );
  url.searchParams.set("per_page", "10");
  assertPinnedDiscogsUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyDiscogsHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

function cacheKey(bareUrl: string): string {
  const parsed = new URL(bareUrl);
  const params: Record<string, string> = {};
  for (const [key, value] of [...parsed.searchParams.entries()].sort(
    (left, right) => (left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0),
  )) {
    if (key === DISCOGS_TOKEN_PARAM) {
      continue;
    }
    params[key] = value;
  }
  return JSON.stringify({
    method: "GET",
    url: parsed.origin + parsed.pathname,
    params,
    auth: QUERY_KEY_CACHE_AUTH,
  });
}

function redact(message: string, token: string): string {
  const secrets = new Set<string>([token, encodeURIComponent(token)]);
  for (const secret of discogsSecrets(token)) {
    secrets.add(secret);
  }
  let next = message;
  for (const secret of secrets) {
    if (secret !== "" && next.includes(secret)) {
      next = next.split(secret).join("[redacted]");
    }
  }
  return next;
}

export function getSharedDiscogsClient(
  run: object,
  context: DiscogsRunContext = {},
): DiscogsClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new DiscogsClient(context);
  clients.set(run, created);
  return created;
}

export function createDiscogsClient(
  context: DiscogsRunContext = {},
): DiscogsClient {
  return new DiscogsClient(context);
}

export class DiscogsClient {
  private readonly fetchImpl: DiscogsFetch;
  private readonly token: string;
  private readonly jsonCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<DiscogsDump>>();

  constructor(context: DiscogsRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    const token = context.token ?? undefined;
    try {
      assertDiscogsActionToken(token);
    } catch (cause: unknown) {
      throw new DiscogsClientError(
        "fail_job",
        "discogs missing token — fail_job",
        undefined,
        { cause },
      );
    }
    this.token = token?.trim() ?? "";
    const header = discogsAuthorizationHeader(this.token);
    if ("Authorization" in header || QUERY_KEY_CACHE_AUTH !== "query-key") {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs query-key must not send Authorization — fail_widget",
      );
    }
  }

  fetchDump(id: string): Promise<DiscogsDump> {
    const name = normalizeDiscogsId(id);
    if (name === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new DiscogsClientError(
          "fail_widget",
          empty
            ? "discogs empty id — fail_widget"
            : "discogs invalid id — fail_widget",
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

  private async loadDump(id: string): Promise<DiscogsDump> {
    const profile = parseDiscogsProfile(
      await this.requestJson(discogsProfileUrl(id)),
    );
    if (profile == null) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs empty id — fail_widget",
      );
    }
    const releases = parseDiscogsCollection(
      await this.requestJson(discogsCollectionUrl(id)),
    );
    if (releases == null) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs collection failed — fail_widget",
      );
    }
    return { profile, releases };
  }

  private requestJson(bareUrl: string): Promise<unknown> {
    const bare = assertPinnedDiscogsUrl(bareUrl);
    const key = cacheKey(bare.href);
    if (key.includes(this.token)) {
      return Promise.reject(
        new DiscogsClientError(
          "fail_widget",
          "discogs cache key must omit the token — fail_widget",
        ),
      );
    }
    const hit = this.jsonCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.readJson(this.withToken(bare.href)).catch(
      (error: unknown) => {
        this.jsonCache.delete(key);
        throw error;
      },
    );
    this.jsonCache.set(key, pending);
    return pending;
  }

  private withToken(bareUrl: string): string {
    const url = new URL(bareUrl);
    url.searchParams.set(DISCOGS_TOKEN_PARAM, this.token);
    if (url.hostname !== PINNED_HOST) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs pinned host — fail_widget",
      );
    }
    return url.href;
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: DISCOGS_ACCEPT,
      "User-Agent": DISCOGS_USER_AGENT,
      ...discogsAuthorizationHeader(this.token),
    };
    if ("Authorization" in headers) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: DISCOGS_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(DISCOGS_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof DiscogsClientError) {
        throw cause;
      }
      const detail = cause instanceof Error ? cause.message : "";
      if (isRedirectFetchError(cause)) {
        throw new DiscogsClientError(
          "fail_widget",
          redact(`discogs redirect — fail_widget ${detail}`, this.token),
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new DiscogsClientError(
          "fail_widget",
          redact(`discogs timeout — fail_widget ${detail}`, this.token),
          undefined,
          { cause },
        );
      }
      throw new DiscogsClientError(
        "fail_widget",
        redact(`discogs request failed — fail_widget ${detail}`, this.token),
        undefined,
        { cause },
      );
    }
    if (classifyDiscogsHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new DiscogsClientError(
        "fail_widget",
        redact(`discogs HTTP ${response.status} — fail_widget`, this.token),
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new DiscogsClientError(
        "fail_widget",
        "discogs invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > DISCOGS_MAX_BYTES) {
      await response.body?.cancel();
      throw new DiscogsClientError(
        "fail_widget",
        "discogs body exceeds 1 MiB — fail_widget",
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
      if (total > DISCOGS_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new DiscogsClientError(
          "fail_widget",
          "discogs body exceeds 1 MiB — fail_widget",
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

export type { DiscogsDump };
