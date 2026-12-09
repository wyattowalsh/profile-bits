/**
 * NuGet public API. Auth none.
 * GET https://azuresearch-usnc.nuget.org/query
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  NUGET_MAX_BYTES,
  NUGET_ORIGIN,
  NUGET_QUERY_PATH,
  NUGET_REDIRECT,
  NUGET_TIMEOUT_MS,
  NUGET_USER_AGENT,
} from "../../../core/src/catalog/nuget.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertNugetActionToken,
  nugetAuthorizationHeader,
  nugetRequiresAuthorization,
} from "./auth.js";
import { normalizeNugetPackage } from "./package.js";
import { type NugetDump, parseNugetDump } from "./payload.js";

export { NUGET_MAX_BYTES, NUGET_TIMEOUT_MS, NUGET_USER_AGENT };

const PINNED_HOST = new URL(NUGET_ORIGIN).hostname;

export class NugetClientError extends Error {
  override readonly name = "NugetClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type NugetFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type NugetRunContext = {
  token?: string;
  fetch?: NugetFetch;
};

const clients = new WeakMap<object, NugetClient>();

export function nugetQueryUrl(packageName: string): string {
  const url = new URL(NUGET_QUERY_PATH, NUGET_ORIGIN);
  url.searchParams.set("q", `packageid:${packageName}`);
  assertPinnedNugetUrl(url.href);
  return url.href;
}

export function assertPinnedNugetUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new NugetClientError("nuget invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new NugetClientError("nuget https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new NugetClientError("nuget url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new NugetClientError("nuget pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new NugetClientError("nuget pinned url — fail_widget");
  }
  if (parsed.pathname !== "/query") {
    throw new NugetClientError("nuget pinned path — fail_widget");
  }
  const keys = [...parsed.searchParams.keys()];
  const query = parsed.searchParams.get("q");
  if (
    keys.length !== 1 ||
    keys[0] !== "q" ||
    query == null ||
    !query.startsWith("packageid:")
  ) {
    throw new NugetClientError("nuget pinned query — fail_widget");
  }
  if (query.slice("packageid:".length).trim() === "") {
    throw new NugetClientError("nuget empty package — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyNugetHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedNugetClient(
  run: object,
  context: NugetRunContext = {},
): NugetClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new NugetClient(context);
  clients.set(run, created);
  return created;
}

export function createNugetClient(context: NugetRunContext = {}): NugetClient {
  return new NugetClient(context);
}

export class NugetClient {
  private readonly fetchImpl: NugetFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<NugetDump>>();

  constructor(context: NugetRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertNugetActionToken(context.token);
    if (nugetRequiresAuthorization()) {
      throw new NugetClientError("nuget auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<NugetDump> {
    const trimmed = identity.trim();
    const normalized = normalizeNugetPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new NugetClientError(
          trimmed.length < 1
            ? "nuget empty package — fail_widget"
            : "nuget invalid package — fail_widget",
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

  private async loadDump(identity: string): Promise<NugetDump> {
    const body = await this.requestJson(nugetQueryUrl(identity));
    const dump = parseNugetDump(body, identity);
    if (dump == null) {
      throw new NugetClientError("nuget invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedNugetUrl(url);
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
        "User-Agent": NUGET_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": NUGET_USER_AGENT,
      ...nugetAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new NugetClientError(
        "nuget must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: NUGET_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(NUGET_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof NugetClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new NugetClientError("nuget redirect — fail_widget", undefined, {
          cause,
        });
      }
      if (isTimeoutError(cause)) {
        throw new NugetClientError("nuget timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new NugetClientError(
        "nuget request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyNugetHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new NugetClientError(
        `nuget HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new NugetClientError(
        "nuget invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > NUGET_MAX_BYTES) {
      await response.body?.cancel();
      throw new NugetClientError("nuget body exceeds 1 MiB — fail_widget");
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
      if (total > NUGET_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new NugetClientError("nuget body exceeds 1 MiB — fail_widget");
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

export type { NugetDump };
