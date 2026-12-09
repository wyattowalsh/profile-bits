/**
 * CRAN public API. Auth none.
 * GET https://cranlogs.r-pkg.org/downloads/total/last-month/{pkg}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  CRAN_MAX_BYTES,
  CRAN_ORIGIN,
  CRAN_REDIRECT,
  CRAN_TIMEOUT_MS,
  CRAN_TOTAL_PREFIX,
  CRAN_USER_AGENT,
} from "../../../core/src/catalog/cran.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertCranActionToken,
  cranAuthorizationHeader,
  cranRequiresAuthorization,
} from "./auth.js";
import { normalizeCranPackage } from "./package.js";
import { type CranDump, parseCranDump } from "./payload.js";

export { CRAN_MAX_BYTES, CRAN_TIMEOUT_MS, CRAN_USER_AGENT };

const PINNED_HOST = new URL(CRAN_ORIGIN).hostname;

export class CranClientError extends Error {
  override readonly name = "CranClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type CranFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CranRunContext = {
  token?: string;
  fetch?: CranFetch;
};

const clients = new WeakMap<object, CranClient>();

export function cranPackageUrl(name: string): string {
  const url = new URL(
    `${CRAN_TOTAL_PREFIX}${encodeURIComponent(name)}`,
    CRAN_ORIGIN,
  );
  assertPinnedCranUrl(url.href);
  return url.href;
}

export function assertPinnedCranUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new CranClientError("cran invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new CranClientError("cran https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CranClientError("cran url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new CranClientError("cran pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new CranClientError("cran pinned url — fail_widget");
  }
  if (
    parsed.search !== "" ||
    !/^\/downloads\/total\/last-month\/[^/]+$/.test(parsed.pathname)
  ) {
    throw new CranClientError("cran pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyCranHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedCranClient(
  run: object,
  context: CranRunContext = {},
): CranClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new CranClient(context);
  clients.set(run, created);
  return created;
}

export function createCranClient(context: CranRunContext = {}): CranClient {
  return new CranClient(context);
}

export class CranClient {
  private readonly fetchImpl: CranFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<CranDump>>();

  constructor(context: CranRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertCranActionToken(context.token);
    if (cranRequiresAuthorization()) {
      throw new CranClientError("cran auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<CranDump> {
    const trimmed = identity.trim();
    const normalized = normalizeCranPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new CranClientError(
          trimmed.length < 1
            ? "cran empty package — fail_widget"
            : "cran invalid package — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(normalized);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(normalized).catch((error: unknown) => {
      this.dumpCache.delete(normalized);
      throw error;
    });
    this.dumpCache.set(normalized, pending);
    return pending;
  }

  private async loadDump(identity: string): Promise<CranDump> {
    const body = await this.requestJson(cranPackageUrl(identity));
    const dump = parseCranDump(body, identity);
    if (dump == null) {
      throw new CranClientError("cran invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedCranUrl(url);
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
        "User-Agent": CRAN_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": CRAN_USER_AGENT,
      ...cranAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new CranClientError(
        "cran must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: CRAN_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(CRAN_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof CranClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new CranClientError("cran redirect — fail_widget", undefined, {
          cause,
        });
      }
      if (isTimeoutError(cause)) {
        throw new CranClientError("cran timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new CranClientError(
        "cran request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyCranHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new CranClientError(
        `cran HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new CranClientError(
        "cran invalid json — fail_widget",
        response.status,
        {
          cause,
        },
      );
    }
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > CRAN_MAX_BYTES) {
      await response.body?.cancel();
      throw new CranClientError("cran body exceeds 1 MiB — fail_widget");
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
      if (total > CRAN_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new CranClientError("cran body exceeds 1 MiB — fail_widget");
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

export type { CranDump };
