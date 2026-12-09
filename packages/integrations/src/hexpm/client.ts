/**
 * Hex public API. Auth none.
 * GET https://hex.pm/api/packages/{name}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  HEXPM_MAX_BYTES,
  HEXPM_ORIGIN,
  HEXPM_PACKAGE_PREFIX,
  HEXPM_REDIRECT,
  HEXPM_TIMEOUT_MS,
  HEXPM_USER_AGENT,
} from "../../../core/src/catalog/hexpm.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertHexpmActionToken,
  hexpmAuthorizationHeader,
  hexpmRequiresAuthorization,
} from "./auth.js";
import { normalizeHexpmPackage } from "./package.js";
import { type HexpmDump, parseHexpmDump } from "./payload.js";

export { HEXPM_MAX_BYTES, HEXPM_TIMEOUT_MS, HEXPM_USER_AGENT };

const PINNED_HOST = new URL(HEXPM_ORIGIN).hostname;

export class HexpmClientError extends Error {
  override readonly name = "HexpmClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type HexpmFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type HexpmRunContext = {
  token?: string;
  fetch?: HexpmFetch;
};

const clients = new WeakMap<object, HexpmClient>();

export function hexpmPackageUrl(name: string): string {
  const url = new URL(
    `${HEXPM_PACKAGE_PREFIX}${encodeURIComponent(name)}`,
    HEXPM_ORIGIN,
  );
  assertPinnedHexpmUrl(url.href);
  return url.href;
}

export function assertPinnedHexpmUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new HexpmClientError("hexpm invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new HexpmClientError("hexpm https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new HexpmClientError("hexpm url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new HexpmClientError("hexpm pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new HexpmClientError("hexpm pinned url — fail_widget");
  }
  if (
    parsed.search !== "" ||
    !/^\/api\/packages\/[^/]+$/.test(parsed.pathname)
  ) {
    throw new HexpmClientError("hexpm pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyHexpmHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedHexpmClient(
  run: object,
  context: HexpmRunContext = {},
): HexpmClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new HexpmClient(context);
  clients.set(run, created);
  return created;
}

export function createHexpmClient(context: HexpmRunContext = {}): HexpmClient {
  return new HexpmClient(context);
}

export class HexpmClient {
  private readonly fetchImpl: HexpmFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<HexpmDump>>();

  constructor(context: HexpmRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertHexpmActionToken(context.token);
    if (hexpmRequiresAuthorization()) {
      throw new HexpmClientError("hexpm auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<HexpmDump> {
    const trimmed = identity.trim();
    const normalized = normalizeHexpmPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new HexpmClientError(
          trimmed.length < 1
            ? "hexpm empty package — fail_widget"
            : "hexpm invalid package — fail_widget",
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

  private async loadDump(identity: string): Promise<HexpmDump> {
    const body = await this.requestJson(hexpmPackageUrl(identity));
    const dump = parseHexpmDump(body, identity);
    if (dump == null) {
      throw new HexpmClientError("hexpm invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedHexpmUrl(url);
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
        "User-Agent": HEXPM_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": HEXPM_USER_AGENT,
      ...hexpmAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new HexpmClientError(
        "hexpm must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: HEXPM_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(HEXPM_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof HexpmClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new HexpmClientError("hexpm redirect — fail_widget", undefined, {
          cause,
        });
      }
      if (isTimeoutError(cause)) {
        throw new HexpmClientError("hexpm timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new HexpmClientError(
        "hexpm request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyHexpmHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new HexpmClientError(
        `hexpm HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new HexpmClientError(
        "hexpm invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > HEXPM_MAX_BYTES) {
      await response.body?.cancel();
      throw new HexpmClientError("hexpm body exceeds 1 MiB — fail_widget");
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
      if (total > HEXPM_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new HexpmClientError("hexpm body exceeds 1 MiB — fail_widget");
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

export type { HexpmDump };
