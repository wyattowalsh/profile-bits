/**
 * OpenAlex public API. Auth none.
 * GET https://api.openalex.org/authors/{id}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */
import {
  OPENALEX_HOST,
  OPENALEX_MAX_BYTES,
  OPENALEX_ORIGIN,
  OPENALEX_REDIRECT,
  OPENALEX_TIMEOUT_MS,
  OPENALEX_USER_AGENT,
} from "../../../core/src/catalog/openalex.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertOpenalexActionToken,
  openalexAuthorizationHeader,
  openalexRequiresAuthorization,
} from "./auth.js";
import { type OpenalexDump, parseOpenalexAuthor } from "./payload.js";

export { OPENALEX_MAX_BYTES, OPENALEX_TIMEOUT_MS, OPENALEX_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const AUTHOR_PATH = /^\/authors\/[A-Za-z0-9_-]{1,64}$/;

export class OpenalexClientError extends Error {
  override readonly name = "OpenalexClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type OpenalexFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type OpenalexRunContext = {
  token?: string;
  fetch?: OpenalexFetch;
};

const clients = new WeakMap<object, OpenalexClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new OpenalexClientError(
      "openalex: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeOpenalexId(id: string): string | undefined {
  const trimmed = id.trim();
  if (trimmed.length < 1) {
    return undefined;
  }
  let segment = trimmed;
  if (trimmed.includes("://")) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return undefined;
    }
    if (
      parsed.hostname !== "openalex.org" &&
      parsed.hostname !== OPENALEX_HOST
    ) {
      return undefined;
    }
    const parts = parsed.pathname.split("/").filter((part) => part.length > 0);
    const last = parts[parts.length - 1];
    if (last === undefined) {
      return undefined;
    }
    segment = last;
  }
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(segment)) {
    return undefined;
  }
  return segment;
}

export function assertPinnedOpenalexUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new OpenalexClientError(
      "openalex invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new OpenalexClientError("openalex https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new OpenalexClientError("openalex url userinfo — fail_widget");
  }
  if (parsed.hostname !== OPENALEX_HOST || parsed.port !== "") {
    throw new OpenalexClientError("openalex pinned host — fail_widget");
  }
  if (parsed.hash !== "" || parsed.search !== "") {
    throw new OpenalexClientError("openalex pinned query — fail_widget");
  }
  if (!AUTHOR_PATH.test(parsed.pathname)) {
    throw new OpenalexClientError("openalex pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function openalexAuthorUrl(id: string): string {
  const url = new URL(`/authors/${id}`, OPENALEX_ORIGIN);
  assertPinnedOpenalexUrl(url.href);
  return url.href;
}

export function classifyOpenalexHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedOpenalexClient(
  run: object,
  context: OpenalexRunContext = {},
): OpenalexClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new OpenalexClient(context);
  clients.set(run, created);
  return created;
}

export function createOpenalexClient(
  context: OpenalexRunContext = {},
): OpenalexClient {
  return new OpenalexClient(context);
}

export class OpenalexClient {
  private readonly fetchImpl: OpenalexFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<OpenalexDump>>();

  constructor(context: OpenalexRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertOpenalexActionToken(context.token);
    if (openalexRequiresAuthorization()) {
      throw new OpenalexClientError("openalex auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<OpenalexDump> {
    const authorId = normalizeOpenalexId(id);
    if (authorId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new OpenalexClientError(
          empty
            ? "openalex empty id — fail_widget"
            : "openalex invalid id — fail_widget",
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

  private async loadDump(id: string): Promise<OpenalexDump> {
    const raw = await this.requestJson(openalexAuthorUrl(id));
    const author = parseOpenalexAuthor(raw);
    if (author == null) {
      throw new OpenalexClientError("openalex empty id — fail_widget");
    }
    return { author };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedOpenalexUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": OPENALEX_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": OPENALEX_USER_AGENT,
      ...openalexAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new OpenalexClientError(
        "openalex must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: OPENALEX_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(OPENALEX_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof OpenalexClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new OpenalexClientError(
          "openalex redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new OpenalexClientError(
          "openalex timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new OpenalexClientError(
        "openalex request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyOpenalexHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new OpenalexClientError(
        `openalex HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new OpenalexClientError(
        "openalex invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > OPENALEX_MAX_BYTES) {
      await response.body?.cancel();
      throw new OpenalexClientError(
        "openalex body exceeds 1 MiB — fail_widget",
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
      if (total > OPENALEX_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new OpenalexClientError(
          "openalex body exceeds 1 MiB — fail_widget",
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

export type { OpenalexDump };
