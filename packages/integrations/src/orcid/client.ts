/**
 * ORCID public API. Auth none.
 * GET https://pub.orcid.org/v3.0/{id}
 * Accept application/json. The public default is XML.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  ORCID_ACCEPT,
  ORCID_MAX_BYTES,
  ORCID_ORIGIN,
  ORCID_RECORD_PREFIX,
  ORCID_REDIRECT,
  ORCID_TIMEOUT_MS,
} from "../../../core/src/catalog/orcid.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertOrcidActionToken,
  orcidAuthorizationHeader,
  orcidRequiresAuthorization,
} from "./auth.js";
import { normalizeOrcidId } from "./id.js";
import { type OrcidDump, parseOrcidRecord } from "./payload.js";

export { ORCID_MAX_BYTES, ORCID_TIMEOUT_MS };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(ORCID_ORIGIN).hostname;

export class OrcidClientError extends Error {
  override readonly name = "OrcidClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type OrcidFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type OrcidRunContext = {
  token?: string;
  fetch?: OrcidFetch;
};

const clients = new WeakMap<object, OrcidClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new OrcidClientError(
      "orcid: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedOrcidUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new OrcidClientError("orcid invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new OrcidClientError("orcid https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new OrcidClientError("orcid url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new OrcidClientError("orcid pinned host — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new OrcidClientError("orcid pinned query — fail_widget");
  }
  if (!parsed.pathname.startsWith(ORCID_RECORD_PREFIX)) {
    throw new OrcidClientError("orcid pinned path — fail_widget");
  }
  const id = decodeURIComponent(
    parsed.pathname.slice(ORCID_RECORD_PREFIX.length),
  );
  if (id.includes("/") || normalizeOrcidId(id) !== id) {
    throw new OrcidClientError("orcid pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function orcidRecordUrl(id: string): string {
  const url = new URL(
    `${ORCID_RECORD_PREFIX}${encodeURIComponent(id)}`,
    ORCID_ORIGIN,
  );
  assertPinnedOrcidUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyOrcidHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedOrcidClient(
  run: object,
  context: OrcidRunContext = {},
): OrcidClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new OrcidClient(context);
  clients.set(run, created);
  return created;
}

export function createOrcidClient(context: OrcidRunContext = {}): OrcidClient {
  return new OrcidClient(context);
}

export class OrcidClient {
  private readonly fetchImpl: OrcidFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<OrcidDump>>();

  constructor(context: OrcidRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertOrcidActionToken(context.token);
    if (orcidRequiresAuthorization()) {
      throw new OrcidClientError("orcid auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<OrcidDump> {
    const orcid = normalizeOrcidId(id);
    if (orcid === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new OrcidClientError(
          empty
            ? "orcid empty id — fail_widget"
            : "orcid invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(orcid);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(orcid).catch((error: unknown) => {
      this.dumpCache.delete(orcid);
      throw error;
    });
    this.dumpCache.set(orcid, pending);
    return pending;
  }

  private async loadDump(orcid: string): Promise<OrcidDump> {
    const body = await this.requestJson(orcidRecordUrl(orcid));
    const dump = parseOrcidRecord(body);
    if (dump == null) {
      throw new OrcidClientError("orcid empty id — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedOrcidUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: { Accept: ORCID_ACCEPT },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: ORCID_ACCEPT,
      ...orcidAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new OrcidClientError(
        "orcid must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: ORCID_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(ORCID_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifyOrcidHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new OrcidClientError(
        `orcid HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new OrcidClientError(
        "orcid invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function mapFetchError(cause: unknown): OrcidClientError {
  if (cause instanceof OrcidClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new OrcidClientError("orcid redirect — fail_widget", undefined, {
      cause,
    });
  }
  if (isTimeoutError(cause)) {
    return new OrcidClientError("orcid timeout — fail_widget", undefined, {
      cause,
    });
  }
  return new OrcidClientError("orcid request failed — fail_widget", undefined, {
    cause,
  });
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > ORCID_MAX_BYTES) {
      await response.body?.cancel();
      throw new OrcidClientError("orcid body exceeds 1 MiB — fail_widget");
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
      if (total > ORCID_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new OrcidClientError("orcid body exceeds 1 MiB — fail_widget");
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

export type { OrcidDump };
