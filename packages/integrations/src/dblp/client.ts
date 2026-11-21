/**
 * DBLP public API. Auth none.
 * GET https://dblp.org/search/author/api?format=json
 * GET https://dblp.org/search/publ/api?format=json
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  DBLP_ACCEPT,
  DBLP_AUTHOR_PATH,
  DBLP_MAX_BYTES,
  DBLP_ORIGIN,
  DBLP_PUBL_PATH,
  DBLP_REDIRECT,
  DBLP_TIMEOUT_MS,
} from "../../../core/src/catalog/dblp.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertDblpActionToken,
  dblpAuthorizationHeader,
  dblpRequiresAuthorization,
} from "./auth.js";
import { normalizeDblpId } from "./id.js";
import { type DblpDump, parseDblpAuthor, parseDblpPubs } from "./payload.js";

export { DBLP_MAX_BYTES, DBLP_TIMEOUT_MS };

const PUBL_LIMIT = "20";
const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(DBLP_ORIGIN).hostname;

export class DblpClientError extends Error {
  override readonly name = "DblpClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type DblpFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type DblpRunContext = {
  token?: string;
  fetch?: DblpFetch;
};

const clients = new WeakMap<object, DblpClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new DblpClientError(
      "dblp: REST /languages is forbidden — fail_widget",
    );
  }
}

function assertQuery(url: URL, names: readonly string[]): void {
  const keys = [...url.searchParams.keys()].sort();
  const expected = [...names].sort();
  if (
    keys.length !== expected.length ||
    keys.some((key, i) => key !== expected[i])
  ) {
    throw new DblpClientError("dblp pinned query — fail_widget");
  }
  if (url.searchParams.get("format") !== "json") {
    throw new DblpClientError("dblp pinned query — fail_widget");
  }
  const q = url.searchParams.get("q");
  if (q == null || q.trim() === "") {
    throw new DblpClientError("dblp empty id — fail_widget");
  }
}

export function assertPinnedDblpUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new DblpClientError("dblp invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new DblpClientError("dblp https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new DblpClientError("dblp url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new DblpClientError("dblp pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new DblpClientError("dblp pinned url — fail_widget");
  }
  if (parsed.pathname === DBLP_AUTHOR_PATH) {
    assertQuery(parsed, ["q", "format"]);
  } else if (parsed.pathname === DBLP_PUBL_PATH) {
    assertQuery(parsed, ["q", "format", "h"]);
    if (parsed.searchParams.get("h") !== PUBL_LIMIT) {
      throw new DblpClientError("dblp pinned query — fail_widget");
    }
  } else {
    throw new DblpClientError("dblp pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function dblpAuthorUrl(id: string): string {
  const url = new URL(DBLP_AUTHOR_PATH, DBLP_ORIGIN);
  url.searchParams.set("q", id);
  url.searchParams.set("format", "json");
  assertPinnedDblpUrl(url.href);
  return url.href;
}

export function dblpPublUrl(id: string): string {
  const url = new URL(DBLP_PUBL_PATH, DBLP_ORIGIN);
  url.searchParams.set("q", `author:${id}:`);
  url.searchParams.set("format", "json");
  url.searchParams.set("h", PUBL_LIMIT);
  assertPinnedDblpUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyDblpHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedDblpClient(
  run: object,
  context: DblpRunContext = {},
): DblpClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new DblpClient(context);
  clients.set(run, created);
  return created;
}

export function createDblpClient(context: DblpRunContext = {}): DblpClient {
  return new DblpClient(context);
}

export class DblpClient {
  private readonly fetchImpl: DblpFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<DblpDump>>();

  constructor(context: DblpRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertDblpActionToken(context.token);
    if (dblpRequiresAuthorization()) {
      throw new DblpClientError("dblp auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<DblpDump> {
    const person = normalizeDblpId(id);
    if (person === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new DblpClientError(
          empty
            ? "dblp empty id — fail_widget"
            : "dblp invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(person);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(person).catch((error: unknown) => {
      this.dumpCache.delete(person);
      throw error;
    });
    this.dumpCache.set(person, pending);
    return pending;
  }

  private async loadDump(person: string): Promise<DblpDump> {
    const authorBody = await this.requestJson(dblpAuthorUrl(person));
    const author = parseDblpAuthor(authorBody);
    if (author == null) {
      throw new DblpClientError("dblp empty id — fail_widget");
    }
    const publBody = await this.requestJson(dblpPublUrl(person));
    const publications = parseDblpPubs(publBody);
    if (publications == null) {
      throw new DblpClientError("dblp publications failed — fail_widget");
    }
    return { author, publications };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedDblpUrl(url);
    const params: Record<string, string> = {};
    for (const [key, value] of parsed.searchParams) {
      params[key] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: "none",
      headers: { Accept: DBLP_ACCEPT },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: DBLP_ACCEPT,
      ...dblpAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new DblpClientError(
        "dblp must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: DBLP_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(DBLP_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifyDblpHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new DblpClientError(
        `dblp HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new DblpClientError(
        "dblp invalid json — fail_widget",
        response.status,
        {
          cause,
        },
      );
    }
  }
}

function mapFetchError(cause: unknown): DblpClientError {
  if (cause instanceof DblpClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new DblpClientError("dblp redirect — fail_widget", undefined, {
      cause,
    });
  }
  if (isTimeoutError(cause)) {
    return new DblpClientError("dblp timeout — fail_widget", undefined, {
      cause,
    });
  }
  return new DblpClientError("dblp request failed — fail_widget", undefined, {
    cause,
  });
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > DBLP_MAX_BYTES) {
      await response.body?.cancel();
      throw new DblpClientError("dblp body exceeds 1 MiB — fail_widget");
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
      if (total > DBLP_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new DblpClientError("dblp body exceeds 1 MiB — fail_widget");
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

export type { DblpDump };
