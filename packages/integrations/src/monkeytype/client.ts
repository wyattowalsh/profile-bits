/**
 * Monkeytype public API. Auth none.
 * GET https://api.monkeytype.com/users/{name}/profile
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  MONKEYTYPE_ACCEPT,
  MONKEYTYPE_MAX_BYTES,
  MONKEYTYPE_ORIGIN,
  MONKEYTYPE_REDIRECT,
  MONKEYTYPE_TIMEOUT_MS,
  MONKEYTYPE_USER_AGENT,
} from "../../../core/src/catalog/monkeytype.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertMonkeytypeActionToken,
  monkeytypeAuthorizationHeader,
  monkeytypeRequiresAuthorization,
} from "./auth.js";
import { type MonkeytypeDump, parseMonkeytypeProfile } from "./payload.js";
import { MONKEYTYPE_USER, normalizeMonkeytypeUser } from "./user.js";

export { MONKEYTYPE_MAX_BYTES, MONKEYTYPE_TIMEOUT_MS, MONKEYTYPE_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(MONKEYTYPE_ORIGIN).hostname;
const PROFILE_PATH = /^\/users\/([A-Za-z0-9_.-]{1,30})\/profile$/;

export class MonkeytypeClientError extends Error {
  override readonly name = "MonkeytypeClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type MonkeytypeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type MonkeytypeRunContext = {
  token?: string;
  fetch?: MonkeytypeFetch;
};

const clients = new WeakMap<object, MonkeytypeClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new MonkeytypeClientError(
      "monkeytype: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedMonkeytypeUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new MonkeytypeClientError(
      "monkeytype invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new MonkeytypeClientError("monkeytype https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new MonkeytypeClientError("monkeytype url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new MonkeytypeClientError("monkeytype pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new MonkeytypeClientError("monkeytype pinned url — fail_widget");
  }
  const match = PROFILE_PATH.exec(parsed.pathname);
  const name = match?.[1];
  if (name === undefined || !MONKEYTYPE_USER.test(name)) {
    throw new MonkeytypeClientError("monkeytype pinned path — fail_widget");
  }
  if ([...parsed.searchParams.keys()].length !== 0) {
    throw new MonkeytypeClientError("monkeytype pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function monkeytypeProfileUrl(user: string): string {
  const url = new URL(`/users/${user}/profile`, MONKEYTYPE_ORIGIN);
  assertPinnedMonkeytypeUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyMonkeytypeHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedMonkeytypeClient(
  run: object,
  context: MonkeytypeRunContext = {},
): MonkeytypeClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new MonkeytypeClient(context);
  clients.set(run, created);
  return created;
}

export function createMonkeytypeClient(
  context: MonkeytypeRunContext = {},
): MonkeytypeClient {
  return new MonkeytypeClient(context);
}

export class MonkeytypeClient {
  private readonly fetchImpl: MonkeytypeFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<MonkeytypeDump>>();

  constructor(context: MonkeytypeRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertMonkeytypeActionToken(context.token);
    if (monkeytypeRequiresAuthorization()) {
      throw new MonkeytypeClientError("monkeytype auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<MonkeytypeDump> {
    const name = normalizeMonkeytypeUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new MonkeytypeClientError(
          empty
            ? "monkeytype empty user — fail_widget"
            : "monkeytype invalid user — fail_widget",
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

  private async loadDump(user: string): Promise<MonkeytypeDump> {
    const dump = parseMonkeytypeProfile(
      await this.requestJson(monkeytypeProfileUrl(user)),
    );
    if (dump == null) {
      throw new MonkeytypeClientError("monkeytype empty user — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedMonkeytypeUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: MONKEYTYPE_ACCEPT,
        "User-Agent": MONKEYTYPE_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: MONKEYTYPE_ACCEPT,
      "User-Agent": MONKEYTYPE_USER_AGENT,
      ...monkeytypeAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new MonkeytypeClientError(
        "monkeytype must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: MONKEYTYPE_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(MONKEYTYPE_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof MonkeytypeClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new MonkeytypeClientError(
          "monkeytype redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new MonkeytypeClientError(
          "monkeytype timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new MonkeytypeClientError(
        "monkeytype request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyMonkeytypeHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new MonkeytypeClientError(
        `monkeytype HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new MonkeytypeClientError(
        "monkeytype invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > MONKEYTYPE_MAX_BYTES) {
      await response.body?.cancel();
      throw new MonkeytypeClientError(
        "monkeytype body exceeds 1 MiB — fail_widget",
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
      if (total > MONKEYTYPE_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new MonkeytypeClientError(
          "monkeytype body exceeds 1 MiB — fail_widget",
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

export type { MonkeytypeDump };
