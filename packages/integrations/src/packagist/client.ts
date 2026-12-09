/**
 * Packagist public API. Auth none.
 * GET https://repo.packagist.org/p2/{vendor}/{pkg}.json
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  PACKAGIST_MAX_BYTES,
  PACKAGIST_ORIGIN,
  PACKAGIST_PACKAGE_PREFIX,
  PACKAGIST_REDIRECT,
  PACKAGIST_TIMEOUT_MS,
  PACKAGIST_USER_AGENT,
} from "../../../core/src/catalog/packagist.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertPackagistActionToken,
  packagistAuthorizationHeader,
  packagistRequiresAuthorization,
} from "./auth.js";
import { normalizePackagistPackage } from "./package.js";
import { type PackagistDump, parsePackagistDump } from "./payload.js";

export { PACKAGIST_MAX_BYTES, PACKAGIST_TIMEOUT_MS, PACKAGIST_USER_AGENT };

const PINNED_HOST = new URL(PACKAGIST_ORIGIN).hostname;

export class PackagistClientError extends Error {
  override readonly name = "PackagistClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type PackagistFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type PackagistRunContext = {
  token?: string;
  fetch?: PackagistFetch;
};

const clients = new WeakMap<object, PackagistClient>();

export function packagistPackageUrl(packageName: string): string {
  const slash = packageName.indexOf("/");
  const vendor = packageName.slice(0, slash);
  const name = packageName.slice(slash + 1);
  const url = new URL(
    `${PACKAGIST_PACKAGE_PREFIX}${encodeURIComponent(vendor)}/${encodeURIComponent(name)}.json`,
    PACKAGIST_ORIGIN,
  );
  assertPinnedPackagistUrl(url.href);
  return url.href;
}

export function assertPinnedPackagistUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new PackagistClientError(
      "packagist invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new PackagistClientError("packagist https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new PackagistClientError("packagist url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new PackagistClientError("packagist pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new PackagistClientError("packagist pinned url — fail_widget");
  }
  if (
    parsed.search !== "" ||
    !/^\/p2\/[^/]+\/[^/]+\.json$/.test(parsed.pathname)
  ) {
    throw new PackagistClientError("packagist pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyPackagistHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedPackagistClient(
  run: object,
  context: PackagistRunContext = {},
): PackagistClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new PackagistClient(context);
  clients.set(run, created);
  return created;
}

export function createPackagistClient(
  context: PackagistRunContext = {},
): PackagistClient {
  return new PackagistClient(context);
}

export class PackagistClient {
  private readonly fetchImpl: PackagistFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<PackagistDump>>();

  constructor(context: PackagistRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertPackagistActionToken(context.token);
    if (packagistRequiresAuthorization()) {
      throw new PackagistClientError("packagist auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<PackagistDump> {
    const trimmed = identity.trim();
    const normalized = normalizePackagistPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new PackagistClientError(
          trimmed.length < 1
            ? "packagist empty package — fail_widget"
            : "packagist invalid package — fail_widget",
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

  private async loadDump(identity: string): Promise<PackagistDump> {
    const body = await this.requestJson(packagistPackageUrl(identity));
    const dump = parsePackagistDump(body, identity);
    if (dump == null) {
      throw new PackagistClientError("packagist invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedPackagistUrl(url);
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
        "User-Agent": PACKAGIST_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": PACKAGIST_USER_AGENT,
      ...packagistAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new PackagistClientError(
        "packagist must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: PACKAGIST_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(PACKAGIST_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof PackagistClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new PackagistClientError(
          "packagist redirect — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      if (isTimeoutError(cause)) {
        throw new PackagistClientError(
          "packagist timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new PackagistClientError(
        "packagist request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyPackagistHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new PackagistClientError(
        `packagist HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new PackagistClientError(
        "packagist invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > PACKAGIST_MAX_BYTES) {
      await response.body?.cancel();
      throw new PackagistClientError(
        "packagist body exceeds 1 MiB — fail_widget",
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
      if (total > PACKAGIST_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new PackagistClientError(
          "packagist body exceeds 1 MiB — fail_widget",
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

export type { PackagistDump };
