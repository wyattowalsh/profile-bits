/**
 * Lemmy public API. Auth none.
 * GET https://{host}/api/v3/user?username={user}
 * SSRF: https, public unicast, redirect manual, hop cap.
 * 10s abort, 1 MiB cap. 401/403/404/429 and an empty identity are fail_widget.
 */

import { promises as dns } from "node:dns";
import {
  LEMMY_MAX_BYTES,
  LEMMY_MAX_REDIRECTS,
  LEMMY_REDIRECT,
  LEMMY_TIMEOUT_MS,
  LEMMY_USER_AGENT,
  LEMMY_USER_PATH,
} from "../../../core/src/catalog/lemmy.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertSafeHttpUrl,
  type HttpLookup,
  HttpSsrfError,
  isPublicUnicast,
  parseIpLiteral,
  resolveValidatedAddresses,
} from "../http/ssrf.ts";
import {
  assertLemmyActionToken,
  lemmyAuthorizationHeader,
  lemmyRequiresAuthorization,
} from "./auth.js";
import { type LemmyDump, parseLemmyUser } from "./payload.js";

export { LEMMY_MAX_BYTES, LEMMY_TIMEOUT_MS, LEMMY_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const USER_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

export class LemmyClientError extends Error {
  override readonly name = "LemmyClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type LemmyFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type LemmyRunContext = {
  token?: string;
  fetch?: LemmyFetch;
  lookup?: HttpLookup;
};

const clients = new WeakMap<object, LemmyClient>();
const defaultLookup: HttpLookup = (hostname, options) =>
  dns.lookup(hostname, options);

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new LemmyClientError(
      "lemmy: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeLemmyUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function normalizeLemmyHost(host: string): string | undefined {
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

export function assertLemmyHop(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = assertSafeHttpUrl(urlString);
  } catch (cause: unknown) {
    if (cause instanceof HttpSsrfError && cause.message === "https only") {
      throw new LemmyClientError("lemmy https only — fail_widget", undefined, {
        cause,
      });
    }
    throw new LemmyClientError("lemmy unsafe url — fail_widget", undefined, {
      cause,
    });
  }
  const literal = parseIpLiteral(parsed.hostname);
  if (literal != null && !isPublicUnicast(literal.address)) {
    throw new LemmyClientError("lemmy private host — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function assertLemmyUrl(urlString: string): URL {
  const parsed = assertLemmyHop(urlString);
  if (parsed.pathname !== LEMMY_USER_PATH || parsed.hash !== "") {
    throw new LemmyClientError("lemmy pinned path — fail_widget");
  }
  const keys = [...parsed.searchParams.keys()];
  const values = parsed.searchParams.getAll("username");
  if (keys.length !== 1 || keys[0] !== "username" || values.length !== 1) {
    throw new LemmyClientError("lemmy pinned query — fail_widget");
  }
  if ((values[0] ?? "").trim() === "") {
    throw new LemmyClientError("lemmy empty user — fail_widget");
  }
  return parsed;
}

export function lemmyUserUrl(host: string, user: string): string {
  const url = new URL(`https://${host}${LEMMY_USER_PATH}`);
  url.searchParams.set("username", user);
  assertLemmyUrl(url.href);
  return url.href;
}

export function classifyLemmyHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedLemmyClient(
  run: object,
  context: LemmyRunContext = {},
): LemmyClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new LemmyClient(context);
  clients.set(run, created);
  return created;
}

export function createLemmyClient(context: LemmyRunContext = {}): LemmyClient {
  return new LemmyClient(context);
}

export class LemmyClient {
  private readonly fetchImpl: LemmyFetch;
  private readonly lookup: HttpLookup;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<LemmyDump>>();

  constructor(context: LemmyRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    this.lookup = context.lookup ?? defaultLookup;
    assertLemmyActionToken(context.token);
    if (lemmyRequiresAuthorization()) {
      throw new LemmyClientError("lemmy auth none — fail_widget");
    }
  }

  fetchDump(user: string, host: string): Promise<LemmyDump> {
    const name = normalizeLemmyUser(user);
    const instance = normalizeLemmyHost(host);
    if (name === undefined || instance === undefined) {
      const empty = user.trim().length < 1 || host.trim().length < 1;
      return Promise.reject(
        new LemmyClientError(
          empty
            ? "lemmy empty user — fail_widget"
            : "lemmy invalid user — fail_widget",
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

  private async loadDump(host: string, user: string): Promise<LemmyDump> {
    const body = await this.requestJson(lemmyUserUrl(host, user));
    const dump = parseLemmyUser(body);
    if (dump == null) {
      throw new LemmyClientError("lemmy empty user — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertLemmyHop(url);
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
        "User-Agent": LEMMY_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const text = await this.getBody(url);
    try {
      return JSON.parse(text) as unknown;
    } catch (cause: unknown) {
      throw new LemmyClientError("lemmy invalid json — fail_widget", undefined, {
        cause,
      });
    }
  }

  private async getBody(start: string): Promise<string> {
    let current = assertLemmyHop(start);
    let redirects = 0;
    const signal = AbortSignal.timeout(LEMMY_TIMEOUT_MS);
    const headers = requestHeaders();
    try {
      for (;;) {
        await guardResolved(current, this.lookup);
        const response = await this.fetchImpl(current.href, {
          method: "GET",
          headers,
          redirect: LEMMY_REDIRECT,
          cache: "no-store",
          signal,
        });
        if (REDIRECT_STATUSES.has(response.status)) {
          await response.body?.cancel();
          redirects += 1;
          if (redirects > LEMMY_MAX_REDIRECTS) {
            throw new LemmyClientError("lemmy too many redirects — fail_widget");
          }
          const location = response.headers.get("location");
          if (location == null || location.trim() === "") {
            throw new LemmyClientError("lemmy redirect — fail_widget");
          }
          current = assertLemmyHop(new URL(location, current).href);
          continue;
        }
        if (classifyLemmyHttp(response.status) !== "render") {
          await response.body?.cancel();
          throw new LemmyClientError(
            `lemmy HTTP ${response.status} — fail_widget`,
            response.status,
          );
        }
        return await readCappedBody(response);
      }
    } catch (cause: unknown) {
      if (cause instanceof LemmyClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new LemmyClientError("lemmy redirect — fail_widget", undefined, {
          cause,
        });
      }
      if (isTimeoutError(cause)) {
        throw new LemmyClientError("lemmy timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new LemmyClientError("lemmy request failed — fail_widget", undefined, {
        cause,
      });
    }
  }
}

function requestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": LEMMY_USER_AGENT,
    ...lemmyAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new LemmyClientError("lemmy must not send Authorization — fail_widget");
  }
  return headers;
}

async function guardResolved(url: URL, lookup: HttpLookup): Promise<void> {
  try {
    await resolveValidatedAddresses(url, lookup);
  } catch (cause: unknown) {
    if (cause instanceof LemmyClientError) {
      throw cause;
    }
    const message = cause instanceof HttpSsrfError ? cause.message : "";
    if (
      message.startsWith("blocked address") ||
      message === "metadata host" ||
      message === "dns returned no addresses"
    ) {
      throw new LemmyClientError("lemmy private host — fail_widget", undefined, {
        cause,
      });
    }
    if (message === "https only") {
      throw new LemmyClientError("lemmy https only — fail_widget", undefined, {
        cause,
      });
    }
    throw new LemmyClientError("lemmy unsafe url — fail_widget", undefined, {
      cause,
    });
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > LEMMY_MAX_BYTES) {
      await response.body?.cancel();
      throw new LemmyClientError("lemmy body exceeds 1 MiB — fail_widget");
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
      if (total > LEMMY_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new LemmyClientError("lemmy body exceeds 1 MiB — fail_widget");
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

export type { LemmyDump };
