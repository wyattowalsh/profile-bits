/**
 * Bluesky public AppView. Auth none.
 * GET /xrpc/app.bsky.actor.getProfile?actor={user}
 * GET /xrpc/app.bsky.feed.getAuthorFeed?actor={user}&limit=5
 * JSON.parse + zod. 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget.
 * Missing token is not fail_job. No Authorization header.
 */
import { BodyLimitError, readBoundedBytes } from "../transport.js";
import {
  assertBlueskyActionToken,
  blueskyAuthorizationHeader,
  blueskyRequiresAuthorization,
} from "./auth.js";
import type { BlueskyInputs } from "./inputs.js";
import {
  BLUESKY_POST_LIMIT,
  type BlueskyDump,
  parseBlueskyPosts,
  parseBlueskyProfile,
} from "./payload.js";
import { BLUESKY_SCOPES } from "./scopes.js";

export const BLUESKY_ORIGIN = "https://public.api.bsky.app";
export const BLUESKY_TIMEOUT_MS = 10_000;
export const BLUESKY_MAX_BYTES = 1_048_576;
export { BLUESKY_POST_LIMIT };

const PROFILE_PATH = "/xrpc/app.bsky.actor.getProfile";
const FEED_PATH = "/xrpc/app.bsky.feed.getAuthorFeed";
const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;

export class BlueskyClientError extends Error {
  override readonly name = "BlueskyClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type BlueskyFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type BlueskyRunContext = {
  token?: string;
  fetch?: BlueskyFetch;
  inputs?: BlueskyInputs;
};

export type RestCacheParts = {
  method: string;
  url: string;
  params: Readonly<Record<string, string>>;
};

const clients = new WeakMap<object, BlueskyClient>();

export function restCacheKey(parts: RestCacheParts): string {
  return JSON.stringify({
    method: parts.method,
    url: parts.url,
    params: parts.params,
  });
}

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new BlueskyClientError(
      "bluesky: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedBlueskyUrl(urlString: string): URL {
  assertNotRestLanguages(urlString);
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new BlueskyClientError(
      "bluesky invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new BlueskyClientError("bluesky https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new BlueskyClientError("bluesky url userinfo — fail_widget");
  }
  if (parsed.hostname !== "public.api.bsky.app" || parsed.port !== "") {
    throw new BlueskyClientError("bluesky pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new BlueskyClientError("bluesky pinned path — fail_widget");
  }
  if (parsed.pathname === PROFILE_PATH) {
    assertActorParams(parsed, false);
    return parsed;
  }
  if (parsed.pathname === FEED_PATH) {
    assertActorParams(parsed, true);
    return parsed;
  }
  throw new BlueskyClientError("bluesky pinned path — fail_widget");
}

export function blueskyProfileUrl(actor: string): string {
  return blueskyUrl(PROFILE_PATH, actor, false);
}

export function blueskyFeedUrl(actor: string): string {
  return blueskyUrl(FEED_PATH, actor, true);
}

export function getSharedBlueskyClient(
  run: object,
  context: BlueskyRunContext = {},
): BlueskyClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new BlueskyClient(context);
  clients.set(run, created);
  return created;
}

export function createBlueskyClient(
  context: BlueskyRunContext = {},
): BlueskyClient {
  return new BlueskyClient(context);
}

export class BlueskyClient {
  readonly scopes = BLUESKY_SCOPES;
  private readonly fetchImpl: BlueskyFetch;
  private readonly restCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<BlueskyDump>>();

  constructor(context: BlueskyRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    if (blueskyRequiresAuthorization()) {
      assertBlueskyActionToken(context.token);
    }
  }

  fetchDump(user: string): Promise<BlueskyDump> {
    const actor = user.trim();
    if (actor.length < 1) {
      return Promise.reject(
        new BlueskyClientError("bluesky empty identity — fail_widget"),
      );
    }
    const hit = this.dumpCache.get(actor);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(actor).catch((error: unknown) => {
      this.dumpCache.delete(actor);
      throw error;
    });
    this.dumpCache.set(actor, pending);
    return pending;
  }

  private async loadDump(actor: string): Promise<BlueskyDump> {
    const profileRaw = await this.requestJson(blueskyProfileUrl(actor));
    const profile = parseBlueskyProfile(profileRaw);
    if (profile == null) {
      throw new BlueskyClientError("bluesky empty identity — fail_widget");
    }
    const posts = parseBlueskyPosts(
      await this.requestJson(blueskyFeedUrl(actor)),
    );
    return { profile, posts };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedBlueskyUrl(url);
    const key = restCacheKey({
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: cacheParams(parsed),
    });
    const hit = this.restCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.readJson(parsed.href).catch((error: unknown) => {
      this.restCache.delete(key);
      throw error;
    });
    this.restCache.set(key, pending);
    return pending;
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...blueskyAuthorizationHeader(undefined),
    };
    if ("Authorization" in headers) {
      throw new BlueskyClientError(
        "bluesky must not send Authorization — fail_widget",
      );
    }
    const signal = AbortSignal.timeout(BLUESKY_TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: "error",
        signal,
      });
    } catch (cause: unknown) {
      throw new BlueskyClientError(
        "bluesky request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new BlueskyClientError(
        `bluesky HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    let body: string;
    try {
      body = new TextDecoder().decode(
        await readBoundedBytes(response, BLUESKY_MAX_BYTES, signal),
      );
    } catch (cause) {
      throw new BlueskyClientError(
        cause instanceof BodyLimitError
          ? "bluesky body exceeds 1 MiB — fail_widget"
          : "bluesky response did not complete — fail_widget",
      );
    }
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new BlueskyClientError("bluesky invalid json — fail_widget", 200, {
        cause,
      });
    }
  }
}

function blueskyUrl(path: string, actor: string, feed: boolean): string {
  const handle = actor.trim();
  if (handle.length < 1) {
    throw new BlueskyClientError("bluesky empty identity — fail_widget");
  }
  const url = new URL(path, BLUESKY_ORIGIN);
  url.searchParams.set("actor", handle);
  if (feed) {
    url.searchParams.set("limit", String(BLUESKY_POST_LIMIT));
  }
  assertPinnedBlueskyUrl(url.href);
  return url.href;
}

function assertActorParams(parsed: URL, feed: boolean): void {
  const keys = [...parsed.searchParams.keys()];
  const expected = feed ? ["actor", "limit"] : ["actor"];
  if (
    keys.length !== expected.length ||
    expected.some((key) => !keys.includes(key))
  ) {
    throw new BlueskyClientError("bluesky pinned path — fail_widget");
  }
  for (const key of expected) {
    if (parsed.searchParams.getAll(key).length !== 1) {
      throw new BlueskyClientError("bluesky pinned path — fail_widget");
    }
  }
  const actor = parsed.searchParams.get("actor");
  if (actor == null || actor.trim().length < 1) {
    throw new BlueskyClientError("bluesky empty identity — fail_widget");
  }
  if (feed && parsed.searchParams.get("limit") !== String(BLUESKY_POST_LIMIT)) {
    throw new BlueskyClientError("bluesky pinned path — fail_widget");
  }
}

function cacheParams(parsed: URL): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of parsed.searchParams) {
    params[key] = value;
  }
  return params;
}
