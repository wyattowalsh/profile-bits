/**
 * Public Reddit JSON. Auth none. User-Agent profile-bits.
 * GET https://www.reddit.com/user/{name}/about.json
 * and, when about.json has no posts array,
 * GET https://www.reddit.com/user/{name}/submitted.json.
 * 10s timeout, 1 MiB body, redirect: "error".
 * 404 / 401 / 403 / 429 are fail_widget.
 */
import {
  REDDIT_MAX_BYTES,
  REDDIT_ORIGIN,
  REDDIT_REDIRECT,
  REDDIT_TIMEOUT_MS,
  REDDIT_USER_AGENT,
  redditAboutUrl,
  redditSubmittedUrl,
} from "../../../core/src/catalog/reddit.ts";
import { RequestCache, type RestCacheParts, restCacheKey } from "../cache.js";
import {
  assertRedditActionToken,
  redditAuthorizationHeader,
  redditRequiresAuthorization,
} from "./auth.js";
import {
  parseRedditDump,
  postsFromList,
  postsFromSubmitted,
  postsIncludedInAbout,
  type RedditDump,
} from "./payload.js";
import { REDDIT_SCOPES } from "./scopes.js";
import { normalizeRedditUsername } from "./user.js";

export type RedditFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CreateRedditClientInput = {
  fetch?: RedditFetch;
};

export {
  REDDIT_MAX_BYTES,
  REDDIT_ORIGIN,
  REDDIT_REDIRECT,
  REDDIT_TIMEOUT_MS,
  REDDIT_USER_AGENT,
  redditAboutUrl,
  redditSubmittedUrl,
};

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const REDDIT_PATH = /^\/user\/[^/]+\/(?:about|submitted)\.json$/;

export class RedditClientError extends Error {
  override readonly name = "RedditClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

const clients = new WeakMap<object, RedditClient>();

export function getSharedRedditClient(
  run: object,
  context: CreateRedditClientInput = {},
): RedditClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new RedditClient(context);
  clients.set(run, created);
  return created;
}

export function createRedditClient(
  context: CreateRedditClientInput = {},
): RedditClient {
  return new RedditClient(context);
}

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new RedditClientError("reddit: REST /languages is forbidden");
  }
}

/** Non-2xx fails the widget, including 404, 401, 403, and 429. */
export function classifyRedditHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function assertPinnedRedditUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new RedditClientError("invalid reddit url", undefined, { cause });
  }
  if (parsed.protocol !== "https:") {
    throw new RedditClientError("https only");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new RedditClientError("url userinfo");
  }
  if (parsed.origin !== REDDIT_ORIGIN || parsed.port !== "") {
    throw new RedditClientError("pinned host");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new RedditClientError("pinned url");
  }
  if (!REDDIT_PATH.test(parsed.pathname)) {
    throw new RedditClientError("pinned path");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

function transportError(cause: unknown): RedditClientError {
  const message = cause instanceof Error ? cause.message : "";
  if (/redirect/i.test(message)) {
    return new RedditClientError("reddit redirect — fail_widget", undefined, {
      cause,
    });
  }
  if (
    (cause instanceof Error &&
      (cause.name === "TimeoutError" || cause.name === "AbortError")) ||
    /timeout|aborted/i.test(message)
  ) {
    return new RedditClientError("reddit timeout — fail_widget", undefined, {
      cause,
    });
  }
  return new RedditClientError(
    "reddit request failed — fail_widget",
    undefined,
    {
      cause,
    },
  );
}

async function cancelBody(response: Response): Promise<void> {
  const body = response.body;
  if (body == null) {
    return;
  }
  try {
    await body.cancel();
  } catch {
    // The body may already be closed.
  }
}

async function readCappedText(response: Response): Promise<string> {
  const lengthRaw = response.headers.get("content-length");
  if (lengthRaw != null && lengthRaw !== "") {
    const length = Number(lengthRaw);
    if (Number.isFinite(length) && length > REDDIT_MAX_BYTES) {
      await cancelBody(response);
      throw new RedditClientError("reddit body exceeds 1 MiB — fail_widget");
    }
  }
  const body = response.body;
  if (body == null) {
    return "";
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let cancelled = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value == null || value.byteLength === 0) {
        continue;
      }
      total += value.byteLength;
      if (total > REDDIT_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new RedditClientError("reddit body exceeds 1 MiB — fail_widget");
      }
      chunks.push(value);
    }
  } finally {
    if (!cancelled) {
      reader.releaseLock();
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(bytes);
}

async function readCappedJson(
  response: Response,
): Promise<Record<string, unknown>> {
  const text = await readCappedText(response);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (cause: unknown) {
    throw new RedditClientError(
      "reddit invalid json — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new RedditClientError("reddit json object required — fail_widget");
  }
  return parsed as Record<string, unknown>;
}

export class RedditClient {
  readonly scopes = REDDIT_SCOPES;
  private readonly fetchImpl: RedditFetch;
  private readonly cache = new RequestCache();

  constructor(context: CreateRedditClientInput = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertRedditActionToken(undefined);
    if (redditRequiresAuthorization()) {
      throw new RedditClientError(
        "reddit: auth none must not require Authorization",
      );
    }
  }

  async fetchDump(user: string): Promise<RedditDump> {
    const name = normalizeRedditUsername(user);
    if (name === undefined) {
      throw new RedditClientError("reddit invalid user — fail_widget");
    }
    const about = await this.getJson(redditAboutUrl(name));
    const included = postsIncludedInAbout(about);
    const posts =
      included == null
        ? postsFromSubmitted(await this.getJson(redditSubmittedUrl(name)))
        : postsFromList(included);
    const dump = parseRedditDump({ about, posts });
    if (dump == null) {
      throw new RedditClientError("reddit invalid about — fail_widget");
    }
    return dump;
  }

  private getJson(url: string): Promise<Record<string, unknown>> {
    const parsed = assertPinnedRedditUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": REDDIT_USER_AGENT,
      },
    };
    return this.cache.get(parts, () => this.sendJson(parsed.href));
  }

  private async sendJson(url: string): Promise<Record<string, unknown>> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": REDDIT_USER_AGENT,
      ...redditAuthorizationHeader(undefined),
    };
    if ("Authorization" in headers) {
      throw new RedditClientError(
        "reddit auth none must not send Authorization",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        redirect: REDDIT_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(REDDIT_TIMEOUT_MS),
        headers,
      });
    } catch (cause: unknown) {
      if (cause instanceof RedditClientError) {
        throw cause;
      }
      throw transportError(cause);
    }
    if (classifyRedditHttp(response.status) !== "render") {
      await cancelBody(response);
      throw new RedditClientError(
        `reddit HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    return readCappedJson(response);
  }
}

export type { RedditDump };
export { restCacheKey };
