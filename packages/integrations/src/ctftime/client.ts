/**
 * CTFtime public API. Auth none.
 * GET https://ctftime.org/api/v1/users/{id}/
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */
import {
  CTFTIME_HOST,
  CTFTIME_MAX_BYTES,
  CTFTIME_ORIGIN,
  CTFTIME_REDIRECT,
  CTFTIME_TIMEOUT_MS,
  CTFTIME_USER_AGENT,
} from "../../../core/src/catalog/ctftime.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertCtftimeActionToken,
  ctftimeAuthorizationHeader,
  ctftimeRequiresAuthorization,
} from "./auth.js";
import { type CtftimeDump, parseCtftimeUser } from "./payload.js";

export { CTFTIME_MAX_BYTES, CTFTIME_TIMEOUT_MS, CTFTIME_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const USER_PATH = /^\/api\/v1\/users\/\d{1,12}\/$/;

export class CtftimeClientError extends Error {
  override readonly name = "CtftimeClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type CtftimeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CtftimeRunContext = {
  token?: string;
  fetch?: CtftimeFetch;
};

const clients = new WeakMap<object, CtftimeClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new CtftimeClientError(
      "ctftime: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeCtftimeId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!/^\d{1,12}$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function assertPinnedCtftimeUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new CtftimeClientError(
      "ctftime invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new CtftimeClientError("ctftime https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CtftimeClientError("ctftime url userinfo — fail_widget");
  }
  if (parsed.hostname !== CTFTIME_HOST || parsed.port !== "") {
    throw new CtftimeClientError("ctftime pinned host — fail_widget");
  }
  if (parsed.hash !== "" || parsed.search !== "") {
    throw new CtftimeClientError("ctftime pinned query — fail_widget");
  }
  if (!USER_PATH.test(parsed.pathname)) {
    throw new CtftimeClientError("ctftime pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function ctftimeUserUrl(id: string): string {
  const url = new URL(`/api/v1/users/${id}/`, CTFTIME_ORIGIN);
  assertPinnedCtftimeUrl(url.href);
  return url.href;
}

export function classifyCtftimeHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedCtftimeClient(
  run: object,
  context: CtftimeRunContext = {},
): CtftimeClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new CtftimeClient(context);
  clients.set(run, created);
  return created;
}

export function createCtftimeClient(
  context: CtftimeRunContext = {},
): CtftimeClient {
  return new CtftimeClient(context);
}

export class CtftimeClient {
  private readonly fetchImpl: CtftimeFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<CtftimeDump>>();

  constructor(context: CtftimeRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertCtftimeActionToken(context.token);
    if (ctftimeRequiresAuthorization()) {
      throw new CtftimeClientError("ctftime auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<CtftimeDump> {
    const authorId = normalizeCtftimeId(id);
    if (authorId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new CtftimeClientError(
          empty
            ? "ctftime empty id — fail_widget"
            : "ctftime invalid id — fail_widget",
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

  private async loadDump(id: string): Promise<CtftimeDump> {
    const raw = await this.requestJson(ctftimeUserUrl(id));
    const dump = parseCtftimeUser(raw);
    if (dump == null) {
      throw new CtftimeClientError("ctftime empty id — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedCtftimeUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": CTFTIME_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": CTFTIME_USER_AGENT,
      ...ctftimeAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new CtftimeClientError(
        "ctftime must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: CTFTIME_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(CTFTIME_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof CtftimeClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new CtftimeClientError(
          "ctftime redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new CtftimeClientError(
          "ctftime timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new CtftimeClientError(
        "ctftime request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyCtftimeHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new CtftimeClientError(
        `ctftime HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new CtftimeClientError(
        "ctftime invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > CTFTIME_MAX_BYTES) {
      await response.body?.cancel();
      throw new CtftimeClientError("ctftime body exceeds 1 MiB — fail_widget");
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
      if (total > CTFTIME_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new CtftimeClientError(
          "ctftime body exceeds 1 MiB — fail_widget",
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

export type { CtftimeDump };
