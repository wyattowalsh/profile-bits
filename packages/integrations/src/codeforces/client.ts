/**
 * Codeforces public API. Auth none.
 * GET https://codeforces.com/api/user.info?handles={user}
 * GET https://codeforces.com/api/user.rating?handle={user}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  CODEFORCES_MAX_BYTES,
  CODEFORCES_ORIGIN,
  CODEFORCES_REDIRECT,
  CODEFORCES_TIMEOUT_MS,
  CODEFORCES_USER_AGENT,
  CODEFORCES_USER_INFO_PATH,
  CODEFORCES_USER_RATING_PATH,
} from "../../../core/src/catalog/codeforces.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertCodeforcesActionToken,
  codeforcesAuthorizationHeader,
  codeforcesRequiresAuthorization,
} from "./auth.js";
import {
  type CodeforcesContest,
  type CodeforcesDump,
  parseCodeforcesContests,
  parseCodeforcesUserInfo,
} from "./payload.js";
import { normalizeCodeforcesUser } from "./user.js";

export { CODEFORCES_MAX_BYTES, CODEFORCES_TIMEOUT_MS, CODEFORCES_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(CODEFORCES_ORIGIN).hostname;

export class CodeforcesClientError extends Error {
  override readonly name = "CodeforcesClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type CodeforcesFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CodeforcesRunContext = {
  token?: string;
  fetch?: CodeforcesFetch;
};

const clients = new WeakMap<object, CodeforcesClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new CodeforcesClientError(
      "codeforces: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedCodeforcesUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new CodeforcesClientError(
      "codeforces invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new CodeforcesClientError("codeforces https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CodeforcesClientError("codeforces url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new CodeforcesClientError("codeforces pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new CodeforcesClientError("codeforces pinned url — fail_widget");
  }
  if (parsed.pathname === CODEFORCES_USER_INFO_PATH) {
    assertOnlyParam(parsed, "handles");
  } else if (parsed.pathname === CODEFORCES_USER_RATING_PATH) {
    assertOnlyParam(parsed, "handle");
  } else {
    throw new CodeforcesClientError("codeforces pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

function assertOnlyParam(url: URL, name: string): void {
  const keys = [...url.searchParams.keys()];
  const values = url.searchParams.getAll(name);
  const value = values[0];
  if (keys.length !== 1 || keys[0] !== name || values.length !== 1) {
    throw new CodeforcesClientError("codeforces pinned query — fail_widget");
  }
  if (value == null || value.trim() === "") {
    throw new CodeforcesClientError("codeforces empty user — fail_widget");
  }
}

export function codeforcesUserInfoUrl(handle: string): string {
  const url = new URL(CODEFORCES_USER_INFO_PATH, CODEFORCES_ORIGIN);
  url.searchParams.set("handles", handle);
  assertPinnedCodeforcesUrl(url.href);
  return url.href;
}

export function codeforcesUserRatingUrl(handle: string): string {
  const url = new URL(CODEFORCES_USER_RATING_PATH, CODEFORCES_ORIGIN);
  url.searchParams.set("handle", handle);
  assertPinnedCodeforcesUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyCodeforcesHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedCodeforcesClient(
  run: object,
  context: CodeforcesRunContext = {},
): CodeforcesClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new CodeforcesClient(context);
  clients.set(run, created);
  return created;
}

export function createCodeforcesClient(
  context: CodeforcesRunContext = {},
): CodeforcesClient {
  return new CodeforcesClient(context);
}

export class CodeforcesClient {
  private readonly fetchImpl: CodeforcesFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<CodeforcesDump>>();

  constructor(context: CodeforcesRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertCodeforcesActionToken(context.token);
    if (codeforcesRequiresAuthorization()) {
      throw new CodeforcesClientError("codeforces auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<CodeforcesDump> {
    const handle = normalizeCodeforcesUser(user);
    if (handle === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new CodeforcesClientError(
          empty
            ? "codeforces empty user — fail_widget"
            : "codeforces invalid user — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(handle);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(handle).catch((error: unknown) => {
      this.dumpCache.delete(handle);
      throw error;
    });
    this.dumpCache.set(handle, pending);
    return pending;
  }

  private async loadDump(handle: string): Promise<CodeforcesDump> {
    const info = await this.requestJson(codeforcesUserInfoUrl(handle));
    const user = parseCodeforcesUserInfo(info);
    if (user == null) {
      throw new CodeforcesClientError("codeforces empty user — fail_widget");
    }
    const rating = await this.requestJson(codeforcesUserRatingUrl(handle));
    const contests = parseCodeforcesContests(rating);
    if (contests == null) {
      throw new CodeforcesClientError(
        "codeforces user.rating failed — fail_widget",
      );
    }
    return { user, contests };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedCodeforcesUrl(url);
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
        "User-Agent": CODEFORCES_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": CODEFORCES_USER_AGENT,
      ...codeforcesAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new CodeforcesClientError(
        "codeforces must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: CODEFORCES_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(CODEFORCES_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof CodeforcesClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new CodeforcesClientError(
          "codeforces redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new CodeforcesClientError(
          "codeforces timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new CodeforcesClientError(
        "codeforces request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyCodeforcesHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new CodeforcesClientError(
        `codeforces HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new CodeforcesClientError(
        "codeforces invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > CODEFORCES_MAX_BYTES) {
      await response.body?.cancel();
      throw new CodeforcesClientError(
        "codeforces body exceeds 1 MiB — fail_widget",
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
      if (total > CODEFORCES_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new CodeforcesClientError(
          "codeforces body exceeds 1 MiB — fail_widget",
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

export type { CodeforcesContest, CodeforcesDump };
