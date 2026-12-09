/**
 * Dev.to public REST. Auth none.
 * GET https://dev.to/api/users/by_username?url={user}
 * GET https://dev.to/api/articles?username={user}&per_page=5
 * JSON.parse + zod. 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */
import { BodyLimitError, readBoundedBytes } from "../transport.js";
import {
  assertDevtoActionToken,
  devtoAuthorizationHeader,
  devtoRequiresAuthorization,
} from "./auth.js";
import type { DevtoInputs } from "./inputs.js";
import {
  DEVTO_ARTICLE_LIMIT,
  type DevtoDump,
  parseDevtoArticles,
  parseDevtoUser,
} from "./payload.js";
import { DEVTO_SCOPES } from "./scopes.js";

export { DEVTO_ARTICLE_LIMIT };

export const DEVTO_ORIGIN = "https://dev.to";
export const DEVTO_TIMEOUT_MS = 10_000;
export const DEVTO_MAX_BYTES = 1_048_576;
/** 401/403/404/429 fail the widget. Any other non-200 does too. */
export const DEVTO_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const USER_PATH = "/api/users/by_username";
const ARTICLES_PATH = "/api/articles";

export class DevtoClientError extends Error {
  override readonly name = "DevtoClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type DevtoFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type DevtoRunContext = {
  token?: string;
  fetch?: DevtoFetch;
  inputs?: DevtoInputs;
};

export type RestCacheParts = {
  method: string;
  url: string;
  params: Readonly<Record<string, string>>;
};

const clients = new WeakMap<object, DevtoClient>();

export function restCacheKey(parts: RestCacheParts): string {
  return JSON.stringify({
    method: parts.method,
    url: parts.url,
    params: parts.params,
  });
}

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new DevtoClientError(
      "devto: REST /languages is forbidden — fail_widget",
    );
  }
}

function assertSingleParam(
  parsed: URL,
  key: string,
  accept: (value: string) => boolean,
): void {
  const values = parsed.searchParams.getAll(key);
  const value = values[0];
  if (values.length !== 1 || value === undefined || !accept(value)) {
    throw new DevtoClientError("devto pinned path — fail_widget");
  }
}

export function assertPinnedDevtoUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new DevtoClientError("devto invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new DevtoClientError("devto https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new DevtoClientError("devto url userinfo — fail_widget");
  }
  if (parsed.hostname !== "dev.to" || parsed.port !== "") {
    throw new DevtoClientError("devto pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new DevtoClientError("devto pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  const keys = [...parsed.searchParams.keys()];
  if (parsed.pathname === USER_PATH) {
    if (keys.length !== 1 || keys[0] !== "url") {
      throw new DevtoClientError("devto pinned path — fail_widget");
    }
    assertSingleParam(parsed, "url", (value) => value.trim().length > 0);
    return parsed;
  }
  if (parsed.pathname === ARTICLES_PATH) {
    if (keys.length !== 2 || keys[0] !== "username" || keys[1] !== "per_page") {
      throw new DevtoClientError("devto pinned path — fail_widget");
    }
    assertSingleParam(parsed, "username", (value) => value.trim().length > 0);
    assertSingleParam(
      parsed,
      "per_page",
      (value) => value === String(DEVTO_ARTICLE_LIMIT),
    );
    return parsed;
  }
  throw new DevtoClientError("devto pinned path — fail_widget");
}

export function devtoUserUrl(user: string): string {
  const url = new URL(USER_PATH, DEVTO_ORIGIN);
  url.searchParams.set("url", user);
  return assertPinnedDevtoUrl(url.href).href;
}

export function devtoArticlesUrl(user: string): string {
  const url = new URL(ARTICLES_PATH, DEVTO_ORIGIN);
  url.searchParams.set("username", user);
  url.searchParams.set("per_page", String(DEVTO_ARTICLE_LIMIT));
  return assertPinnedDevtoUrl(url.href).href;
}

export function getSharedDevtoClient(
  run: object,
  context: DevtoRunContext = {},
): DevtoClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new DevtoClient(context);
  clients.set(run, created);
  return created;
}

export function createDevtoClient(context: DevtoRunContext = {}): DevtoClient {
  return new DevtoClient(context);
}

function cacheParams(parsed: URL): Record<string, string> {
  const params: Record<string, string> = {};
  for (const key of [...parsed.searchParams.keys()].sort()) {
    const value = parsed.searchParams.get(key);
    if (value !== null) {
      params[key] = value;
    }
  }
  return params;
}

export class DevtoClient {
  readonly scopes = DEVTO_SCOPES;
  private readonly fetchImpl: DevtoFetch;
  private readonly restCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<DevtoDump>>();

  constructor(context: DevtoRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    if (devtoRequiresAuthorization()) {
      assertDevtoActionToken(context.token);
    }
  }

  fetchDump(user: string): Promise<DevtoDump> {
    const id = user.trim();
    if (id.length < 1) {
      return Promise.reject(
        new DevtoClientError("devto empty user — fail_widget"),
      );
    }
    const hit = this.dumpCache.get(id);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(id).catch((error: unknown) => {
      this.dumpCache.delete(id);
      throw error;
    });
    this.dumpCache.set(id, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<DevtoDump> {
    const rawUser = await this.requestJson(devtoUserUrl(id));
    const user = parseDevtoUser(rawUser);
    if (user == null) {
      throw new DevtoClientError("devto empty identity — fail_widget");
    }
    const rawArticles = await this.requestJson(devtoArticlesUrl(id));
    const articles = parseDevtoArticles(rawArticles, DEVTO_ARTICLE_LIMIT);
    if (articles == null) {
      throw new DevtoClientError("devto invalid articles — fail_widget");
    }
    return { user, articles };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedDevtoUrl(url);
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
      ...devtoAuthorizationHeader(undefined),
    };
    if ("Authorization" in headers) {
      throw new DevtoClientError(
        "devto must not send Authorization — fail_widget",
      );
    }
    const signal = AbortSignal.timeout(DEVTO_TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: "error",
        signal,
      });
    } catch (cause: unknown) {
      throw new DevtoClientError(
        "devto request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new DevtoClientError(
        `devto HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    let body: string;
    try {
      body = new TextDecoder().decode(
        await readBoundedBytes(response, DEVTO_MAX_BYTES, signal),
      );
    } catch (cause) {
      throw new DevtoClientError(
        cause instanceof BodyLimitError
          ? "devto body exceeds 1 MiB — fail_widget"
          : "devto response did not complete — fail_widget",
      );
    }
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new DevtoClientError("devto invalid json — fail_widget", 200, {
        cause,
      });
    }
  }
}
