/**
 * Bitbucket public API. Auth none.
 * GET https://api.bitbucket.org/2.0/users/{user}
 * GET https://api.bitbucket.org/2.0/repositories/{user}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  BITBUCKET_MAX_BYTES,
  BITBUCKET_ORIGIN,
  BITBUCKET_REDIRECT,
  BITBUCKET_REPOS_PREFIX,
  BITBUCKET_TIMEOUT_MS,
  BITBUCKET_USER_AGENT,
  BITBUCKET_USERS_PREFIX,
} from "../../../core/src/catalog/bitbucket.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertBitbucketActionToken,
  bitbucketAuthorizationHeader,
  bitbucketRequiresAuthorization,
} from "./auth.js";
import { type BitbucketDump, parseBitbucketDump } from "./payload.js";
import { normalizeBitbucketUser } from "./user.js";

export { BITBUCKET_MAX_BYTES, BITBUCKET_TIMEOUT_MS, BITBUCKET_USER_AGENT };

const PINNED_HOST = new URL(BITBUCKET_ORIGIN).hostname;

export class BitbucketClientError extends Error {
  override readonly name = "BitbucketClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type BitbucketFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type BitbucketRunContext = {
  token?: string;
  fetch?: BitbucketFetch;
};

const clients = new WeakMap<object, BitbucketClient>();

export function bitbucketUserUrl(user: string): string {
  const url = new URL(
    `${BITBUCKET_USERS_PREFIX}${encodeURIComponent(user)}`,
    BITBUCKET_ORIGIN,
  );
  assertPinnedBitbucketUrl(url.href);
  return url.href;
}

export function bitbucketReposUrl(user: string): string {
  const url = new URL(
    `${BITBUCKET_REPOS_PREFIX}${encodeURIComponent(user)}`,
    BITBUCKET_ORIGIN,
  );
  assertPinnedBitbucketUrl(url.href);
  return url.href;
}

export function assertPinnedBitbucketUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new BitbucketClientError(
      "bitbucket invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new BitbucketClientError("bitbucket https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new BitbucketClientError("bitbucket url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new BitbucketClientError("bitbucket pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new BitbucketClientError("bitbucket pinned url — fail_widget");
  }
  const userPath = /^\/2\.0\/users\/[^/]+$/;
  const repoPath = /^\/2\.0\/repositories\/[^/]+$/;
  if (
    parsed.search !== "" ||
    (!userPath.test(parsed.pathname) && !repoPath.test(parsed.pathname))
  ) {
    throw new BitbucketClientError("bitbucket pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyBitbucketHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedBitbucketClient(
  run: object,
  context: BitbucketRunContext = {},
): BitbucketClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new BitbucketClient(context);
  clients.set(run, created);
  return created;
}

export function createBitbucketClient(
  context: BitbucketRunContext = {},
): BitbucketClient {
  return new BitbucketClient(context);
}

export class BitbucketClient {
  private readonly fetchImpl: BitbucketFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<BitbucketDump>>();

  constructor(context: BitbucketRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertBitbucketActionToken(context.token);
    if (bitbucketRequiresAuthorization()) {
      throw new BitbucketClientError("bitbucket auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<BitbucketDump> {
    const trimmed = identity.trim();
    const normalized = normalizeBitbucketUser(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new BitbucketClientError(
          trimmed.length < 1
            ? "bitbucket empty user — fail_widget"
            : "bitbucket invalid user — fail_widget",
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

  private async loadDump(identity: string): Promise<BitbucketDump> {
    const profile = await this.requestJson(bitbucketUserUrl(identity));
    const repos = await this.requestJson(bitbucketReposUrl(identity));
    const dump = parseBitbucketDump({ user: identity, profile, repos });
    if (dump == null) {
      throw new BitbucketClientError("bitbucket invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedBitbucketUrl(url);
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
        "User-Agent": BITBUCKET_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": BITBUCKET_USER_AGENT,
      ...bitbucketAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new BitbucketClientError(
        "bitbucket must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: BITBUCKET_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(BITBUCKET_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof BitbucketClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new BitbucketClientError(
          "bitbucket redirect — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      if (isTimeoutError(cause)) {
        throw new BitbucketClientError(
          "bitbucket timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new BitbucketClientError(
        "bitbucket request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyBitbucketHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new BitbucketClientError(
        `bitbucket HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new BitbucketClientError(
        "bitbucket invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > BITBUCKET_MAX_BYTES) {
      await response.body?.cancel();
      throw new BitbucketClientError(
        "bitbucket body exceeds 1 MiB — fail_widget",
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
      if (total > BITBUCKET_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new BitbucketClientError(
          "bitbucket body exceeds 1 MiB — fail_widget",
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

export type { BitbucketDump };
