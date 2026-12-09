/**
 * AtCoder public API. Auth none.
 * GET https://atcoder.jp/users/{user}/history/json
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */
import {
  ATCODER_HOST,
  ATCODER_MAX_BYTES,
  ATCODER_ORIGIN,
  ATCODER_REDIRECT,
  ATCODER_TIMEOUT_MS,
  ATCODER_USER_AGENT,
} from "../../../core/src/catalog/atcoder.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertAtcoderActionToken,
  atcoderAuthorizationHeader,
  atcoderRequiresAuthorization,
} from "./auth.js";
import { type AtcoderDump, parseAtcoderHistory } from "./payload.js";

export { ATCODER_MAX_BYTES, ATCODER_TIMEOUT_MS, ATCODER_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const HISTORY_PATH = /^\/users\/[A-Za-z0-9_]{1,32}\/history\/json$/;

export class AtcoderClientError extends Error {
  override readonly name = "AtcoderClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type AtcoderFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type AtcoderRunContext = {
  token?: string;
  fetch?: AtcoderFetch;
};

const clients = new WeakMap<object, AtcoderClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new AtcoderClientError(
      "atcoder: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeAtcoderUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!/^[A-Za-z0-9_]{1,32}$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function assertPinnedAtcoderUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new AtcoderClientError(
      "atcoder invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new AtcoderClientError("atcoder https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new AtcoderClientError("atcoder url userinfo — fail_widget");
  }
  if (parsed.hostname !== ATCODER_HOST || parsed.port !== "") {
    throw new AtcoderClientError("atcoder pinned host — fail_widget");
  }
  if (parsed.hash !== "" || parsed.search !== "") {
    throw new AtcoderClientError("atcoder pinned query — fail_widget");
  }
  if (!HISTORY_PATH.test(parsed.pathname)) {
    throw new AtcoderClientError("atcoder pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function atcoderHistoryUrl(user: string): string {
  const url = new URL(`/users/${user}/history/json`, ATCODER_ORIGIN);
  assertPinnedAtcoderUrl(url.href);
  return url.href;
}

export function classifyAtcoderHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedAtcoderClient(
  run: object,
  context: AtcoderRunContext = {},
): AtcoderClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new AtcoderClient(context);
  clients.set(run, created);
  return created;
}

export function createAtcoderClient(
  context: AtcoderRunContext = {},
): AtcoderClient {
  return new AtcoderClient(context);
}

export class AtcoderClient {
  private readonly fetchImpl: AtcoderFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<AtcoderDump>>();

  constructor(context: AtcoderRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertAtcoderActionToken(context.token);
    if (atcoderRequiresAuthorization()) {
      throw new AtcoderClientError("atcoder auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<AtcoderDump> {
    const handle = normalizeAtcoderUser(user);
    if (handle === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new AtcoderClientError(
          empty
            ? "atcoder empty user — fail_widget"
            : "atcoder invalid user — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(handle);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(handle).catch((error: unknown) => {
      this.dumpCache.delete(handle);
      throw error;
    });
    this.dumpCache.set(handle, pending);
    return pending;
  }

  private async loadDump(user: string): Promise<AtcoderDump> {
    const raw = await this.requestJson(atcoderHistoryUrl(user));
    const history = parseAtcoderHistory(raw);
    if (history == null) {
      throw new AtcoderClientError("atcoder history failed — fail_widget");
    }
    return { user, history };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedAtcoderUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": ATCODER_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": ATCODER_USER_AGENT,
      ...atcoderAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new AtcoderClientError(
        "atcoder must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: ATCODER_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(ATCODER_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof AtcoderClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new AtcoderClientError(
          "atcoder redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new AtcoderClientError(
          "atcoder timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new AtcoderClientError(
        "atcoder request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyAtcoderHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new AtcoderClientError(
        `atcoder HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new AtcoderClientError(
        "atcoder invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > ATCODER_MAX_BYTES) {
      await response.body?.cancel();
      throw new AtcoderClientError("atcoder body exceeds 1 MiB — fail_widget");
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
      if (total > ATCODER_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new AtcoderClientError(
          "atcoder body exceeds 1 MiB — fail_widget",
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
  const haystack = `${error.message} ${cause}`.toLowerCase();
  return haystack.includes("redirect");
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

export type { AtcoderDump };
