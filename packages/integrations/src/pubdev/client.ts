/**
 * pub.dev public API. Auth none.
 * GET https://pub.dev/api/packages/{name}
 * GET https://pub.dev/api/packages/{name}/score
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  PUBDEV_MAX_BYTES,
  PUBDEV_ORIGIN,
  PUBDEV_PACKAGE_PREFIX,
  PUBDEV_REDIRECT,
  PUBDEV_SCORE_SUFFIX,
  PUBDEV_TIMEOUT_MS,
  PUBDEV_USER_AGENT,
} from "../../../core/src/catalog/pubdev.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertPubdevActionToken,
  pubdevAuthorizationHeader,
  pubdevRequiresAuthorization,
} from "./auth.js";
import { normalizePubdevPackage } from "./package.js";
import { type PubdevDump, parsePubdevDump } from "./payload.js";

export { PUBDEV_MAX_BYTES, PUBDEV_TIMEOUT_MS, PUBDEV_USER_AGENT };

const PINNED_HOST = new URL(PUBDEV_ORIGIN).hostname;

export class PubdevClientError extends Error {
  override readonly name = "PubdevClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type PubdevFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type PubdevRunContext = {
  token?: string;
  fetch?: PubdevFetch;
};

const clients = new WeakMap<object, PubdevClient>();

export function pubdevPackageUrl(name: string): string {
  const url = new URL(
    `${PUBDEV_PACKAGE_PREFIX}${encodeURIComponent(name)}`,
    PUBDEV_ORIGIN,
  );
  assertPinnedPubdevUrl(url.href);
  return url.href;
}

export function pubdevScoreUrl(name: string): string {
  const url = new URL(
    `${PUBDEV_PACKAGE_PREFIX}${encodeURIComponent(name)}${PUBDEV_SCORE_SUFFIX}`,
    PUBDEV_ORIGIN,
  );
  assertPinnedPubdevUrl(url.href);
  return url.href;
}

export function assertPinnedPubdevUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new PubdevClientError("pubdev invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new PubdevClientError("pubdev https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new PubdevClientError("pubdev url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new PubdevClientError("pubdev pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new PubdevClientError("pubdev pinned url — fail_widget");
  }
  const detail = /^\/api\/packages\/[^/]+$/;
  const score = /^\/api\/packages\/[^/]+\/score$/;
  if (
    parsed.search !== "" ||
    (!detail.test(parsed.pathname) && !score.test(parsed.pathname))
  ) {
    throw new PubdevClientError("pubdev pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyPubdevHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedPubdevClient(
  run: object,
  context: PubdevRunContext = {},
): PubdevClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new PubdevClient(context);
  clients.set(run, created);
  return created;
}

export function createPubdevClient(
  context: PubdevRunContext = {},
): PubdevClient {
  return new PubdevClient(context);
}

export class PubdevClient {
  private readonly fetchImpl: PubdevFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<PubdevDump>>();

  constructor(context: PubdevRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertPubdevActionToken(context.token);
    if (pubdevRequiresAuthorization()) {
      throw new PubdevClientError("pubdev auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<PubdevDump> {
    const trimmed = identity.trim();
    const normalized = normalizePubdevPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new PubdevClientError(
          trimmed.length < 1
            ? "pubdev empty package — fail_widget"
            : "pubdev invalid package — fail_widget",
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

  private async loadDump(identity: string): Promise<PubdevDump> {
    const detail = await this.requestJson(pubdevPackageUrl(identity));
    const score = await this.requestJson(pubdevScoreUrl(identity));
    const dump = parsePubdevDump({ name: identity, detail, score });
    if (dump == null) {
      throw new PubdevClientError("pubdev invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedPubdevUrl(url);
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
        "User-Agent": PUBDEV_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": PUBDEV_USER_AGENT,
      ...pubdevAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new PubdevClientError(
        "pubdev must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: PUBDEV_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(PUBDEV_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof PubdevClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new PubdevClientError(
          "pubdev redirect — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      if (isTimeoutError(cause)) {
        throw new PubdevClientError("pubdev timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new PubdevClientError(
        "pubdev request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyPubdevHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new PubdevClientError(
        `pubdev HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new PubdevClientError(
        "pubdev invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > PUBDEV_MAX_BYTES) {
      await response.body?.cancel();
      throw new PubdevClientError("pubdev body exceeds 1 MiB — fail_widget");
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
      if (total > PUBDEV_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new PubdevClientError("pubdev body exceeds 1 MiB — fail_widget");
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

export type { PubdevDump };
