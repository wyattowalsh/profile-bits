/**
 * SourceHut public GraphQL. Auth none.
 * POST https://meta.sr.ht/query
 * Cache key is JSON.stringify({ query, variables }).
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  SOURCEHUT_ACCEPT,
  SOURCEHUT_MAX_BYTES,
  SOURCEHUT_QUERY_PATH,
  SOURCEHUT_QUERY_URL,
  SOURCEHUT_REDIRECT,
  SOURCEHUT_TIMEOUT_MS,
  SOURCEHUT_USER_AGENT,
} from "../../../core/src/catalog/sourcehut.ts";
import {
  assertSourcehutActionToken,
  sourcehutAuthorizationHeader,
  sourcehutRequiresAuthorization,
} from "./auth.js";
import { parseSourcehutDump, type SourcehutDump } from "./payload.js";
import { normalizeSourcehutUser } from "./user.js";

export { SOURCEHUT_MAX_BYTES, SOURCEHUT_TIMEOUT_MS, SOURCEHUT_USER_AGENT };

export const SOURCEHUT_QUERY = `query sourcehutUser($username: String!) {
  user(username: $username) {
    canonicalName
    username
    url
    location
    bio
    repositories {
      results {
        name
        description
        visibility
      }
    }
  }
}`;

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(SOURCEHUT_QUERY_URL).hostname;

export class SourcehutClientError extends Error {
  override readonly name = "SourcehutClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type SourcehutFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type SourcehutRunContext = {
  token?: string;
  fetch?: SourcehutFetch;
};

const clients = new WeakMap<object, SourcehutClient>();

export function sourcehutCacheKey(
  query: string,
  variables: Readonly<Record<string, string>>,
): string {
  return JSON.stringify({ query, variables });
}

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new SourcehutClientError(
      "sourcehut: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedSourcehutUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new SourcehutClientError(
      "sourcehut invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new SourcehutClientError("sourcehut https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SourcehutClientError("sourcehut url userinfo — fail_widget");
  }
  if (
    parsed.hostname !== PINNED_HOST ||
    parsed.port !== "" ||
    /^https:\/\/[^/?#]+:\d+/.test(urlString)
  ) {
    throw new SourcehutClientError("sourcehut pinned host — fail_widget");
  }
  if (
    parsed.pathname !== SOURCEHUT_QUERY_PATH ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new SourcehutClientError("sourcehut pinned url — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifySourcehutHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedSourcehutClient(
  run: object,
  context: SourcehutRunContext = {},
): SourcehutClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new SourcehutClient(context);
  clients.set(run, created);
  return created;
}

export function createSourcehutClient(
  context: SourcehutRunContext = {},
): SourcehutClient {
  return new SourcehutClient(context);
}

export class SourcehutClient {
  private readonly fetchImpl: SourcehutFetch;
  private readonly dumpCache = new Map<string, Promise<SourcehutDump>>();

  constructor(context: SourcehutRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertSourcehutActionToken(context.token);
    if (sourcehutRequiresAuthorization()) {
      throw new SourcehutClientError("sourcehut auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<SourcehutDump> {
    const username = normalizeSourcehutUser(user);
    if (username === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new SourcehutClientError(
          empty
            ? "sourcehut empty user — fail_widget"
            : "sourcehut invalid user — fail_widget",
        ),
      );
    }
    const key = sourcehutCacheKey(SOURCEHUT_QUERY, { username });
    const parsed: unknown = JSON.parse(key);
    const query =
      parsed != null &&
      typeof parsed === "object" &&
      "query" in parsed &&
      typeof parsed.query === "string"
        ? parsed.query
        : "";
    if (key === "POST /graphql" || query !== SOURCEHUT_QUERY) {
      return Promise.reject(
        new SourcehutClientError(
          "sourcehut cache key must include query — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(username).catch((error: unknown) => {
      this.dumpCache.delete(key);
      throw error;
    });
    this.dumpCache.set(key, pending);
    return pending;
  }

  private async loadDump(username: string): Promise<SourcehutDump> {
    const body = await this.postQuery(username);
    const dump = parseSourcehutDump(body);
    if (dump == null) {
      throw new SourcehutClientError("sourcehut empty user — fail_widget");
    }
    return dump;
  }

  private async postQuery(username: string): Promise<unknown> {
    assertPinnedSourcehutUrl(SOURCEHUT_QUERY_URL);
    const headers: Record<string, string> = {
      Accept: SOURCEHUT_ACCEPT,
      "Content-Type": "application/json",
      "User-Agent": SOURCEHUT_USER_AGENT,
      ...sourcehutAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new SourcehutClientError(
        "sourcehut must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(SOURCEHUT_QUERY_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          query: SOURCEHUT_QUERY,
          variables: { username },
        }),
        redirect: SOURCEHUT_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(SOURCEHUT_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifySourcehutHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new SourcehutClientError(
        `sourcehut HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const text = await readCappedBody(response);
    try {
      return JSON.parse(text) as unknown;
    } catch (cause: unknown) {
      throw new SourcehutClientError(
        "sourcehut invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function mapFetchError(cause: unknown): SourcehutClientError {
  if (cause instanceof SourcehutClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new SourcehutClientError(
      "sourcehut redirect — fail_widget",
      undefined,
      { cause },
    );
  }
  if (isTimeoutError(cause)) {
    return new SourcehutClientError(
      "sourcehut timeout — fail_widget",
      undefined,
      { cause },
    );
  }
  return new SourcehutClientError(
    "sourcehut request failed — fail_widget",
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > SOURCEHUT_MAX_BYTES) {
      await response.body?.cancel();
      throw new SourcehutClientError(
        "sourcehut body exceeds 1 MiB — fail_widget",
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
      if (total > SOURCEHUT_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new SourcehutClientError(
          "sourcehut body exceeds 1 MiB — fail_widget",
        );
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

export type { SourcehutDump };
