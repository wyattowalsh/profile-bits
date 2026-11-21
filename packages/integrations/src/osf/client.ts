/**
 * OSF public API. Auth none.
 * GET https://api.osf.io/v2/users/{id}/
 * GET https://api.osf.io/v2/users/{id}/nodes/
 * Trailing slashes avoid the JSON:API redirect. redirect: "error".
 * 10s abort, 1 MiB cap.
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  OSF_ACCEPT,
  OSF_MAX_BYTES,
  OSF_ORIGIN,
  OSF_REDIRECT,
  OSF_TIMEOUT_MS,
  OSF_USERS_PREFIX,
} from "../../../core/src/catalog/osf.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertOsfActionToken,
  osfAuthorizationHeader,
  osfRequiresAuthorization,
} from "./auth.js";
import { normalizeOsfId } from "./id.js";
import { type OsfDump, parseOsfNodes, parseOsfUser } from "./payload.js";

export { OSF_MAX_BYTES, OSF_TIMEOUT_MS };

const NODE_PAGE_SIZE = "8";
const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(OSF_ORIGIN).hostname;

export class OsfClientError extends Error {
  override readonly name = "OsfClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type OsfFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type OsfRunContext = {
  token?: string;
  fetch?: OsfFetch;
};

const clients = new WeakMap<object, OsfClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new OsfClientError("osf: REST /languages is forbidden — fail_widget");
  }
}

export function assertPinnedOsfUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new OsfClientError("osf invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new OsfClientError("osf https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new OsfClientError("osf url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new OsfClientError("osf pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new OsfClientError("osf pinned url — fail_widget");
  }
  const match = /^\/v2\/users\/([^/]+)\/(nodes\/)?$/.exec(parsed.pathname);
  const segment = match?.[1];
  if (
    match == null ||
    segment === undefined ||
    !parsed.pathname.startsWith(OSF_USERS_PREFIX)
  ) {
    throw new OsfClientError("osf pinned path — fail_widget");
  }
  let id: string;
  try {
    id = decodeURIComponent(segment);
  } catch (cause: unknown) {
    throw new OsfClientError("osf pinned path — fail_widget", undefined, {
      cause,
    });
  }
  if (normalizeOsfId(id) !== id) {
    throw new OsfClientError("osf pinned path — fail_widget");
  }
  const nodes = match[2] === "nodes/";
  const keys = [...parsed.searchParams.keys()];
  if (nodes) {
    if (
      keys.length !== 1 ||
      keys[0] !== "page[size]" ||
      parsed.searchParams.get("page[size]") !== NODE_PAGE_SIZE
    ) {
      throw new OsfClientError("osf pinned query — fail_widget");
    }
  } else if (keys.length !== 0) {
    throw new OsfClientError("osf pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function osfUserUrl(id: string): string {
  const url = new URL(
    `${OSF_USERS_PREFIX}${encodeURIComponent(id)}/`,
    OSF_ORIGIN,
  );
  assertPinnedOsfUrl(url.href);
  return url.href;
}

export function osfNodesUrl(id: string): string {
  const url = new URL(
    `${OSF_USERS_PREFIX}${encodeURIComponent(id)}/nodes/`,
    OSF_ORIGIN,
  );
  url.searchParams.set("page[size]", NODE_PAGE_SIZE);
  assertPinnedOsfUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyOsfHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedOsfClient(
  run: object,
  context: OsfRunContext = {},
): OsfClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new OsfClient(context);
  clients.set(run, created);
  return created;
}

export function createOsfClient(context: OsfRunContext = {}): OsfClient {
  return new OsfClient(context);
}

export class OsfClient {
  private readonly fetchImpl: OsfFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<OsfDump>>();

  constructor(context: OsfRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertOsfActionToken(context.token);
    if (osfRequiresAuthorization()) {
      throw new OsfClientError("osf auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<OsfDump> {
    const userId = normalizeOsfId(id);
    if (userId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new OsfClientError(
          empty ? "osf empty id — fail_widget" : "osf invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(userId);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(userId).catch((error: unknown) => {
      this.dumpCache.delete(userId);
      throw error;
    });
    this.dumpCache.set(userId, pending);
    return pending;
  }

  private async loadDump(userId: string): Promise<OsfDump> {
    const userBody = await this.requestJson(osfUserUrl(userId));
    const user = parseOsfUser(userBody);
    if (user == null) {
      throw new OsfClientError("osf empty id — fail_widget");
    }
    const nodesBody = await this.requestJson(osfNodesUrl(userId));
    const nodes = parseOsfNodes(nodesBody);
    if (nodes == null) {
      throw new OsfClientError("osf nodes failed — fail_widget");
    }
    return { user, nodes };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedOsfUrl(url);
    const params: Record<string, string> = {};
    for (const [key, value] of parsed.searchParams) {
      params[key] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: "none",
      headers: { Accept: OSF_ACCEPT },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: OSF_ACCEPT,
      ...osfAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new OsfClientError("osf must not send Authorization — fail_widget");
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: OSF_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(OSF_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifyOsfHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new OsfClientError(
        `osf HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new OsfClientError(
        "osf invalid json — fail_widget",
        response.status,
        {
          cause,
        },
      );
    }
  }
}

function mapFetchError(cause: unknown): OsfClientError {
  if (cause instanceof OsfClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new OsfClientError("osf redirect — fail_widget", undefined, {
      cause,
    });
  }
  if (isTimeoutError(cause)) {
    return new OsfClientError("osf timeout — fail_widget", undefined, {
      cause,
    });
  }
  return new OsfClientError("osf request failed — fail_widget", undefined, {
    cause,
  });
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > OSF_MAX_BYTES) {
      await response.body?.cancel();
      throw new OsfClientError("osf body exceeds 1 MiB — fail_widget");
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
      if (total > OSF_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new OsfClientError("osf body exceeds 1 MiB — fail_widget");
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

export type { OsfDump };
