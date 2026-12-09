/**
 * Mastodon public API. Auth none.
 * GET https://{host}/api/v1/accounts/lookup?acct={user}
 * GET https://{host}/api/v1/accounts/{id}/statuses?limit=5
 * SSRF: https, public unicast, redirect manual, hop cap.
 * 10s abort, 1 MiB cap. 401/403/404/429 and an empty identity are fail_widget.
 */

import { promises as dns } from "node:dns";
import {
  MASTODON_LOOKUP_PATH,
  MASTODON_MAX_BYTES,
  MASTODON_MAX_REDIRECTS,
  MASTODON_REDIRECT,
  MASTODON_STATUSES_PATH_PREFIX,
  MASTODON_TIMEOUT_MS,
  MASTODON_USER_AGENT,
} from "../../../core/src/catalog/mastodon.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertSafeHttpUrl,
  type HttpLookup,
  HttpSsrfError,
  isPublicUnicast,
  parseIpLiteral,
} from "../http/ssrf.ts";
import type { pinnedHttpsGet } from "../pinned-https.js";
import { BodyLimitError, readBoundedBytes } from "../transport.js";
import { validatedHttpsGet } from "../validated-https.js";
import {
  assertMastodonActionToken,
  mastodonAuthorizationHeader,
  mastodonRequiresAuthorization,
} from "./auth.js";
import {
  type MastodonDump,
  type MastodonPost,
  mastodonAccountId,
  parseMastodonAccount,
  parseMastodonPosts,
} from "./payload.js";

export { MASTODON_MAX_BYTES, MASTODON_TIMEOUT_MS, MASTODON_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const USER_PATTERN = /^[A-Za-z0-9._-]{1,64}(?:@[A-Za-z0-9.-]{1,253})?$/;

export class MastodonClientError extends Error {
  override readonly name = "MastodonClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type MastodonFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type MastodonRunContext = {
  token?: string;
  fetch?: MastodonFetch;
  get?: typeof pinnedHttpsGet;
  signal?: AbortSignal;
  lookup?: HttpLookup;
};

const clients = new WeakMap<object, MastodonClient>();
const defaultLookup: HttpLookup = (hostname, options) =>
  dns.lookup(hostname, options);

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new MastodonClientError(
      "mastodon: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeMastodonUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function normalizeMastodonHost(host: string): string | undefined {
  const trimmed = host.trim().replace(/\.$/, "").toLowerCase();
  if (
    trimmed.length < 1 ||
    trimmed.length > 253 ||
    trimmed.includes("://") ||
    trimmed.includes("/") ||
    trimmed.includes("@") ||
    trimmed.includes("..") ||
    trimmed.startsWith(".") ||
    trimmed.startsWith("-")
  ) {
    return undefined;
  }
  if (!/^[a-z0-9.-]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function assertMastodonHop(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = assertSafeHttpUrl(urlString);
  } catch (cause: unknown) {
    if (cause instanceof HttpSsrfError && cause.message === "https only") {
      throw new MastodonClientError(
        "mastodon https only — fail_widget",
        undefined,
        { cause },
      );
    }
    throw new MastodonClientError(
      "mastodon unsafe url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  const literal = parseIpLiteral(parsed.hostname);
  if (literal != null && !isPublicUnicast(literal.address)) {
    throw new MastodonClientError("mastodon private host — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function assertMastodonUrl(
  urlString: string,
  kind: "lookup" | "statuses",
): URL {
  const parsed = assertMastodonHop(urlString);
  if (parsed.hash !== "") {
    throw new MastodonClientError("mastodon pinned url — fail_widget");
  }
  if (kind === "lookup") {
    if (parsed.pathname !== MASTODON_LOOKUP_PATH) {
      throw new MastodonClientError("mastodon pinned path — fail_widget");
    }
    assertOnlyParam(parsed, "acct");
  } else if (!/^\/api\/v1\/accounts\/[0-9]+\/statuses$/.test(parsed.pathname)) {
    throw new MastodonClientError("mastodon pinned path — fail_widget");
  } else {
    assertOnlyParam(parsed, "limit");
  }
  return parsed;
}

function assertOnlyParam(url: URL, name: string): void {
  const keys = [...url.searchParams.keys()];
  const values = url.searchParams.getAll(name);
  const value = values[0];
  if (keys.length !== 1 || keys[0] !== name || values.length !== 1) {
    throw new MastodonClientError("mastodon pinned query — fail_widget");
  }
  if (value == null || value.trim() === "") {
    throw new MastodonClientError("mastodon empty user — fail_widget");
  }
}

export function mastodonLookupUrl(host: string, user: string): string {
  const url = new URL(`https://${host}${MASTODON_LOOKUP_PATH}`);
  url.searchParams.set("acct", user);
  assertMastodonUrl(url.href, "lookup");
  return url.href;
}

export function mastodonStatusesUrl(host: string, id: string): string {
  if (!/^[0-9]+$/.test(id)) {
    throw new MastodonClientError("mastodon empty user — fail_widget");
  }
  const url = new URL(
    `https://${host}${MASTODON_STATUSES_PATH_PREFIX}/${id}/statuses`,
  );
  url.searchParams.set("limit", "5");
  assertMastodonUrl(url.href, "statuses");
  return url.href;
}

export function classifyMastodonHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedMastodonClient(
  run: object,
  context: MastodonRunContext = {},
): MastodonClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new MastodonClient(context);
  clients.set(run, created);
  return created;
}

export function createMastodonClient(
  context: MastodonRunContext = {},
): MastodonClient {
  return new MastodonClient(context);
}

export class MastodonClient {
  private readonly fetchImpl?: MastodonFetch;
  private readonly get?: typeof pinnedHttpsGet;
  private readonly signal?: AbortSignal;
  private readonly lookup: HttpLookup;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<MastodonDump>>();

  constructor(context: MastodonRunContext = {}) {
    this.fetchImpl = context.fetch;
    this.get = context.get;
    this.signal = context.signal;
    this.lookup = context.lookup ?? defaultLookup;
    assertMastodonActionToken(context.token);
    if (mastodonRequiresAuthorization()) {
      throw new MastodonClientError("mastodon auth none — fail_widget");
    }
  }

  fetchDump(user: string, host: string): Promise<MastodonDump> {
    const name = normalizeMastodonUser(user);
    const instance = normalizeMastodonHost(host);
    if (name === undefined || instance === undefined) {
      const empty = user.trim().length < 1 || host.trim().length < 1;
      return Promise.reject(
        new MastodonClientError(
          empty
            ? "mastodon empty user — fail_widget"
            : "mastodon invalid user — fail_widget",
        ),
      );
    }
    const key = `${instance}\n${name}`;
    const hit = this.dumpCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(instance, name).catch((error: unknown) => {
      this.dumpCache.delete(key);
      throw error;
    });
    this.dumpCache.set(key, pending);
    return pending;
  }

  private async loadDump(host: string, user: string): Promise<MastodonDump> {
    const account = await this.requestJson(mastodonLookupUrl(host, user));
    const profile = parseMastodonAccount(account);
    const id = mastodonAccountId(account);
    if (profile == null || id == null) {
      throw new MastodonClientError("mastodon empty user — fail_widget");
    }
    const statuses = await this.requestJson(mastodonStatusesUrl(host, id));
    const posts = parseMastodonPosts(statuses);
    if (posts == null) {
      throw new MastodonClientError("mastodon statuses failed — fail_widget");
    }
    return { profile, posts };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertMastodonHop(url);
    const params: Record<string, string> = {};
    for (const [key, value] of parsed.searchParams) {
      params[key] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": MASTODON_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const body = await this.getBody(url);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new MastodonClientError(
        "mastodon invalid json — fail_widget",
        undefined,
        { cause },
      );
    }
  }

  private async getBody(start: string): Promise<string> {
    let current = assertMastodonHop(start);
    let redirects = 0;
    const timeout = AbortSignal.timeout(MASTODON_TIMEOUT_MS);
    const signal =
      this.signal === undefined
        ? timeout
        : AbortSignal.any([this.signal, timeout]);
    const headers = requestHeaders();
    try {
      for (;;) {
        const response = await validatedHttpsGet({
          url: current,
          lookup: this.lookup,
          signal,
          headers,
          fetch: this.fetchImpl,
          get: this.get,
          redirect: MASTODON_REDIRECT,
        });
        if (REDIRECT_STATUSES.has(response.status)) {
          await response.body?.cancel();
          redirects += 1;
          if (redirects > MASTODON_MAX_REDIRECTS) {
            throw new MastodonClientError(
              "mastodon too many redirects — fail_widget",
            );
          }
          const location = response.headers.get("location");
          if (location == null || location.trim() === "") {
            throw new MastodonClientError("mastodon redirect — fail_widget");
          }
          const next = assertMastodonHop(new URL(location, current).href);
          if (next.hostname !== current.hostname) {
            throw new MastodonClientError(
              "mastodon redirect left host — fail_widget",
            );
          }
          current = next;
          continue;
        }
        if (classifyMastodonHttp(response.status) !== "render") {
          await response.body?.cancel();
          throw new MastodonClientError(
            `mastodon HTTP ${response.status} — fail_widget`,
            response.status,
          );
        }
        return new TextDecoder().decode(
          await readBoundedBytes(response, MASTODON_MAX_BYTES, signal),
        );
      }
    } catch (cause: unknown) {
      if (cause instanceof MastodonClientError) {
        throw cause;
      }
      if (cause instanceof BodyLimitError) {
        throw new MastodonClientError(
          "mastodon body exceeds 1 MiB — fail_widget",
          undefined,
          { cause },
        );
      }
      if (cause instanceof HttpSsrfError) {
        const reason =
          cause.message.startsWith("blocked address") ||
          cause.message === "metadata host" ||
          cause.message === "dns returned no addresses"
            ? "private host"
            : "unsafe url";
        throw new MastodonClientError(
          `mastodon ${reason} — fail_widget`,
          undefined,
          { cause },
        );
      }
      if (isRedirectFetchError(cause)) {
        throw new MastodonClientError(
          "mastodon redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new MastodonClientError(
          "mastodon timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new MastodonClientError(
        "mastodon request failed — fail_widget",
        undefined,
        { cause },
      );
    }
  }
}

function requestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": MASTODON_USER_AGENT,
    ...mastodonAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new MastodonClientError(
      "mastodon must not send Authorization — fail_widget",
    );
  }
  return headers;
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

export type { MastodonPost };
