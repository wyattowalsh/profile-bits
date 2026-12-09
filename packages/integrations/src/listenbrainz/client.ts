/**
 * ListenBrainz public API. Auth none.
 * GET https://api.listenbrainz.org/1/user/{user}/listen-count
 * GET https://api.listenbrainz.org/1/user/{user}/listens?count=5
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  LISTENBRAINZ_MAX_BYTES,
  LISTENBRAINZ_ORIGIN,
  LISTENBRAINZ_REDIRECT,
  LISTENBRAINZ_TIMEOUT_MS,
  LISTENBRAINZ_USER_AGENT,
  LISTENBRAINZ_USER_PREFIX,
} from "../../../core/src/catalog/listenbrainz.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertListenbrainzActionToken,
  listenbrainzAuthorizationHeader,
  listenbrainzRequiresAuthorization,
} from "./auth.js";
import {
  type ListenbrainzDump,
  parseListenCount,
  parseListenTracks,
} from "./payload.js";

export {
  LISTENBRAINZ_MAX_BYTES,
  LISTENBRAINZ_TIMEOUT_MS,
  LISTENBRAINZ_USER_AGENT,
};

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(LISTENBRAINZ_ORIGIN).hostname;
const USER_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export class ListenbrainzClientError extends Error {
  override readonly name = "ListenbrainzClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type ListenbrainzFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type ListenbrainzRunContext = {
  token?: string;
  fetch?: ListenbrainzFetch;
};

const clients = new WeakMap<object, ListenbrainzClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new ListenbrainzClientError(
      "listenbrainz: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeListenbrainzUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function assertPinnedListenbrainzUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new ListenbrainzClientError(
      "listenbrainz invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new ListenbrainzClientError("listenbrainz https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new ListenbrainzClientError(
      "listenbrainz url userinfo — fail_widget",
    );
  }
  if (
    parsed.hostname !== PINNED_HOST ||
    parsed.port !== "" ||
    parsed.hash !== ""
  ) {
    throw new ListenbrainzClientError("listenbrainz pinned host — fail_widget");
  }
  const countPath = new RegExp(
    `^${LISTENBRAINZ_USER_PREFIX}/[A-Za-z0-9_-]+/listen-count$`,
  );
  const listensPath = new RegExp(
    `^${LISTENBRAINZ_USER_PREFIX}/[A-Za-z0-9_-]+/listens$`,
  );
  if (countPath.test(parsed.pathname)) {
    if (parsed.search !== "") {
      throw new ListenbrainzClientError(
        "listenbrainz pinned query — fail_widget",
      );
    }
  } else if (listensPath.test(parsed.pathname)) {
    if (
      [...parsed.searchParams.keys()].join(",") !== "count" ||
      parsed.searchParams.get("count") !== "5"
    ) {
      throw new ListenbrainzClientError(
        "listenbrainz pinned query — fail_widget",
      );
    }
  } else {
    throw new ListenbrainzClientError("listenbrainz pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function listenCountUrl(user: string): string {
  const url = new URL(
    `${LISTENBRAINZ_USER_PREFIX}/${encodeURIComponent(user)}/listen-count`,
    LISTENBRAINZ_ORIGIN,
  );
  assertPinnedListenbrainzUrl(url.href);
  return url.href;
}

export function listenTracksUrl(user: string): string {
  const url = new URL(
    `${LISTENBRAINZ_USER_PREFIX}/${encodeURIComponent(user)}/listens`,
    LISTENBRAINZ_ORIGIN,
  );
  url.searchParams.set("count", "5");
  assertPinnedListenbrainzUrl(url.href);
  return url.href;
}

export function classifyListenbrainzHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedListenbrainzClient(
  run: object,
  context: ListenbrainzRunContext = {},
): ListenbrainzClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new ListenbrainzClient(context);
  clients.set(run, created);
  return created;
}

export function createListenbrainzClient(
  context: ListenbrainzRunContext = {},
): ListenbrainzClient {
  return new ListenbrainzClient(context);
}

export class ListenbrainzClient {
  private readonly fetchImpl: ListenbrainzFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<ListenbrainzDump>>();

  constructor(context: ListenbrainzRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertListenbrainzActionToken(context.token);
    if (listenbrainzRequiresAuthorization()) {
      throw new ListenbrainzClientError("listenbrainz auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<ListenbrainzDump> {
    const name = normalizeListenbrainzUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new ListenbrainzClientError(
          empty
            ? "listenbrainz empty user — fail_widget"
            : "listenbrainz invalid user — fail_widget",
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

  private async loadDump(user: string): Promise<ListenbrainzDump> {
    const countBody = await this.requestJson(listenCountUrl(user));
    const parsedCount = parseListenCount(countBody);
    if (parsedCount === null) {
      throw new ListenbrainzClientError(
        "listenbrainz empty user — fail_widget",
      );
    }
    const tracksBody = await this.requestJson(listenTracksUrl(user));
    const tracks = parseListenTracks(tracksBody);
    if (tracks == null) {
      throw new ListenbrainzClientError(
        "listenbrainz listens failed — fail_widget",
      );
    }
    const dump: ListenbrainzDump = { user, tracks };
    if (parsedCount !== undefined) {
      dump.listenCount = parsedCount;
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedListenbrainzUrl(url);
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
        "User-Agent": LISTENBRAINZ_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": LISTENBRAINZ_USER_AGENT,
      ...listenbrainzAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new ListenbrainzClientError(
        "listenbrainz must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: LISTENBRAINZ_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(LISTENBRAINZ_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (
        cause instanceof Error &&
        cause.message.toLowerCase().includes("redirect")
      ) {
        throw new ListenbrainzClientError(
          "listenbrainz redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (
        cause instanceof Error &&
        (cause.name === "TimeoutError" ||
          cause.message.toLowerCase().includes("timeout") ||
          cause.message.toLowerCase().includes("aborted"))
      ) {
        throw new ListenbrainzClientError(
          "listenbrainz timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new ListenbrainzClientError(
        "listenbrainz request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyListenbrainzHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new ListenbrainzClientError(
        `listenbrainz HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new ListenbrainzClientError(
        "listenbrainz invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > LISTENBRAINZ_MAX_BYTES) {
      await response.body?.cancel();
      throw new ListenbrainzClientError(
        "listenbrainz body exceeds 1 MiB — fail_widget",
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
      if (total > LISTENBRAINZ_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new ListenbrainzClientError(
          "listenbrainz body exceeds 1 MiB — fail_widget",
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

export type { ListenbrainzDump };
