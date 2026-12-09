/**
 * Kitsu public API. Auth none.
 * GET https://kitsu.io/api/edge/users?filter[name]=
 * GET https://kitsu.io/api/edge/users/{id}/library-entries
 * User-Agent profile-bits. Accept application/vnd.api+json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  KITSU_ACCEPT,
  KITSU_MAX_BYTES,
  KITSU_ORIGIN,
  KITSU_REDIRECT,
  KITSU_TIMEOUT_MS,
  KITSU_USER_AGENT,
  KITSU_USERS_PATH,
} from "../../../core/src/catalog/kitsu.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertKitsuActionToken,
  kitsuAuthorizationHeader,
  kitsuRequiresAuthorization,
} from "./auth.js";
import {
  type KitsuDump,
  parseKitsuLibrary,
  parseKitsuUsers,
} from "./payload.js";
import { KITSU_USER, normalizeKitsuUser } from "./user.js";

export { KITSU_MAX_BYTES, KITSU_TIMEOUT_MS, KITSU_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(KITSU_ORIGIN).hostname;
const LIBRARY_PATH = /^\/api\/edge\/users\/(\d{1,20})\/library-entries$/;

export class KitsuClientError extends Error {
  override readonly name = "KitsuClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type KitsuFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type KitsuRunContext = {
  token?: string;
  fetch?: KitsuFetch;
};

const clients = new WeakMap<object, KitsuClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new KitsuClientError(
      "kitsu: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedKitsuUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new KitsuClientError("kitsu invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new KitsuClientError("kitsu https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new KitsuClientError("kitsu url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new KitsuClientError("kitsu pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new KitsuClientError("kitsu pinned url — fail_widget");
  }
  const keys = [...parsed.searchParams.keys()];
  if (parsed.pathname === KITSU_USERS_PATH) {
    const name = parsed.searchParams.get("filter[name]");
    if (
      keys.length !== 1 ||
      keys[0] !== "filter[name]" ||
      name == null ||
      !KITSU_USER.test(name)
    ) {
      throw new KitsuClientError("kitsu pinned query — fail_widget");
    }
  } else if (LIBRARY_PATH.test(parsed.pathname)) {
    if (
      keys.length !== 1 ||
      keys[0] !== "page[limit]" ||
      parsed.searchParams.get("page[limit]") !== "20"
    ) {
      throw new KitsuClientError("kitsu pinned query — fail_widget");
    }
  } else {
    throw new KitsuClientError("kitsu pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function kitsuUsersUrl(user: string): string {
  const url = new URL(KITSU_USERS_PATH, KITSU_ORIGIN);
  url.searchParams.set("filter[name]", user);
  assertPinnedKitsuUrl(url.href);
  return url.href;
}

export function kitsuLibraryUrl(id: string): string {
  const url = new URL(`/api/edge/users/${id}/library-entries`, KITSU_ORIGIN);
  url.searchParams.set("page[limit]", "20");
  assertPinnedKitsuUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyKitsuHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedKitsuClient(
  run: object,
  context: KitsuRunContext = {},
): KitsuClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new KitsuClient(context);
  clients.set(run, created);
  return created;
}

export function createKitsuClient(context: KitsuRunContext = {}): KitsuClient {
  return new KitsuClient(context);
}

export class KitsuClient {
  private readonly fetchImpl: KitsuFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<KitsuDump>>();

  constructor(context: KitsuRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertKitsuActionToken(context.token);
    if (kitsuRequiresAuthorization()) {
      throw new KitsuClientError("kitsu auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<KitsuDump> {
    const name = normalizeKitsuUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new KitsuClientError(
          empty
            ? "kitsu empty user — fail_widget"
            : "kitsu invalid user — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(name);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(name).catch((error: unknown) => {
      this.dumpCache.delete(name);
      throw error;
    });
    this.dumpCache.set(name, pending);
    return pending;
  }

  private async loadDump(user: string): Promise<KitsuDump> {
    const profile = parseKitsuUsers(
      await this.requestJson(kitsuUsersUrl(user)),
    );
    if (profile == null) {
      throw new KitsuClientError("kitsu empty user — fail_widget");
    }
    const entries = parseKitsuLibrary(
      await this.requestJson(kitsuLibraryUrl(profile.id)),
    );
    if (entries == null) {
      throw new KitsuClientError("kitsu library failed — fail_widget");
    }
    return { user: profile, entries };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedKitsuUrl(url);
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
        Accept: KITSU_ACCEPT,
        "User-Agent": KITSU_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: KITSU_ACCEPT,
      "User-Agent": KITSU_USER_AGENT,
      ...kitsuAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new KitsuClientError(
        "kitsu must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: KITSU_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(KITSU_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof KitsuClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new KitsuClientError("kitsu redirect — fail_widget", undefined, {
          cause,
        });
      }
      if (isTimeoutError(cause)) {
        throw new KitsuClientError("kitsu timeout — fail_widget", undefined, {
          cause,
        });
      }
      throw new KitsuClientError(
        "kitsu request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyKitsuHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new KitsuClientError(
        `kitsu HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new KitsuClientError(
        "kitsu invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > KITSU_MAX_BYTES) {
      await response.body?.cancel();
      throw new KitsuClientError("kitsu body exceeds 1 MiB — fail_widget");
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
      if (total > KITSU_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new KitsuClientError("kitsu body exceeds 1 MiB — fail_widget");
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

export type { KitsuDump };
