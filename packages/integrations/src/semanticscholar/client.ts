/**
 * Semantic Scholar public API. Auth none.
 * GET https://api.semanticscholar.org/graph/v1/author/{id}
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  SEMANTICSCHOLAR_ACCEPT,
  SEMANTICSCHOLAR_AUTHOR_PREFIX,
  SEMANTICSCHOLAR_FIELDS,
  SEMANTICSCHOLAR_MAX_BYTES,
  SEMANTICSCHOLAR_ORIGIN,
  SEMANTICSCHOLAR_REDIRECT,
  SEMANTICSCHOLAR_TIMEOUT_MS,
} from "../../../core/src/catalog/semanticscholar.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertSemanticscholarActionToken,
  semanticscholarAuthorizationHeader,
  semanticscholarRequiresAuthorization,
} from "./auth.js";
import { normalizeSemanticscholarId } from "./id.js";
import { parseS2Author, type S2Dump } from "./payload.js";

export { SEMANTICSCHOLAR_MAX_BYTES, SEMANTICSCHOLAR_TIMEOUT_MS };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(SEMANTICSCHOLAR_ORIGIN).hostname;

export class SemanticscholarClientError extends Error {
  override readonly name = "SemanticscholarClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type SemanticscholarFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type SemanticscholarRunContext = {
  token?: string;
  fetch?: SemanticscholarFetch;
};

const clients = new WeakMap<object, SemanticscholarClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new SemanticscholarClientError(
      "semanticscholar: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedSemanticscholarUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new SemanticscholarClientError(
      "semanticscholar invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new SemanticscholarClientError(
      "semanticscholar https only — fail_widget",
    );
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SemanticscholarClientError(
      "semanticscholar url userinfo — fail_widget",
    );
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new SemanticscholarClientError(
      "semanticscholar pinned host — fail_widget",
    );
  }
  if (parsed.hash !== "") {
    throw new SemanticscholarClientError(
      "semanticscholar pinned url — fail_widget",
    );
  }
  if (!parsed.pathname.startsWith(SEMANTICSCHOLAR_AUTHOR_PREFIX)) {
    throw new SemanticscholarClientError(
      "semanticscholar pinned path — fail_widget",
    );
  }
  const id = decodeURIComponent(
    parsed.pathname.slice(SEMANTICSCHOLAR_AUTHOR_PREFIX.length),
  );
  if (id.includes("/") || normalizeSemanticscholarId(id) !== id) {
    throw new SemanticscholarClientError(
      "semanticscholar pinned path — fail_widget",
    );
  }
  const keys = [...parsed.searchParams.keys()];
  if (
    keys.length !== 1 ||
    keys[0] !== "fields" ||
    parsed.searchParams.get("fields") !== SEMANTICSCHOLAR_FIELDS
  ) {
    throw new SemanticscholarClientError(
      "semanticscholar pinned query — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function semanticscholarAuthorUrl(id: string): string {
  const url = new URL(
    `${SEMANTICSCHOLAR_AUTHOR_PREFIX}${encodeURIComponent(id)}`,
    SEMANTICSCHOLAR_ORIGIN,
  );
  url.searchParams.set("fields", SEMANTICSCHOLAR_FIELDS);
  assertPinnedSemanticscholarUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifySemanticscholarHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedSemanticscholarClient(
  run: object,
  context: SemanticscholarRunContext = {},
): SemanticscholarClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new SemanticscholarClient(context);
  clients.set(run, created);
  return created;
}

export function createSemanticscholarClient(
  context: SemanticscholarRunContext = {},
): SemanticscholarClient {
  return new SemanticscholarClient(context);
}

export class SemanticscholarClient {
  private readonly fetchImpl: SemanticscholarFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<S2Dump>>();

  constructor(context: SemanticscholarRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertSemanticscholarActionToken(context.token);
    if (semanticscholarRequiresAuthorization()) {
      throw new SemanticscholarClientError(
        "semanticscholar auth none — fail_widget",
      );
    }
  }

  fetchDump(id: string): Promise<S2Dump> {
    const authorId = normalizeSemanticscholarId(id);
    if (authorId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new SemanticscholarClientError(
          empty
            ? "semanticscholar empty id — fail_widget"
            : "semanticscholar invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(authorId);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(authorId).catch((error: unknown) => {
      this.dumpCache.delete(authorId);
      throw error;
    });
    this.dumpCache.set(authorId, pending);
    return pending;
  }

  private async loadDump(authorId: string): Promise<S2Dump> {
    const body = await this.requestJson(semanticscholarAuthorUrl(authorId));
    const dump = parseS2Author(body);
    if (dump == null) {
      throw new SemanticscholarClientError(
        "semanticscholar empty id — fail_widget",
      );
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedSemanticscholarUrl(url);
    const params: Record<string, string> = {};
    for (const [key, value] of parsed.searchParams) {
      params[key] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: "none",
      headers: { Accept: SEMANTICSCHOLAR_ACCEPT },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: SEMANTICSCHOLAR_ACCEPT,
      ...semanticscholarAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new SemanticscholarClientError(
        "semanticscholar must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: SEMANTICSCHOLAR_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(SEMANTICSCHOLAR_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifySemanticscholarHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new SemanticscholarClientError(
        `semanticscholar HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new SemanticscholarClientError(
        "semanticscholar invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function mapFetchError(cause: unknown): SemanticscholarClientError {
  if (cause instanceof SemanticscholarClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new SemanticscholarClientError(
      "semanticscholar redirect — fail_widget",
      undefined,
      { cause },
    );
  }
  if (isTimeoutError(cause)) {
    return new SemanticscholarClientError(
      "semanticscholar timeout — fail_widget",
      undefined,
      { cause },
    );
  }
  return new SemanticscholarClientError(
    "semanticscholar request failed — fail_widget",
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > SEMANTICSCHOLAR_MAX_BYTES) {
      await response.body?.cancel();
      throw new SemanticscholarClientError(
        "semanticscholar body exceeds 1 MiB — fail_widget",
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
      if (total > SEMANTICSCHOLAR_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new SemanticscholarClientError(
          "semanticscholar body exceeds 1 MiB — fail_widget",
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

export type { S2Dump };
