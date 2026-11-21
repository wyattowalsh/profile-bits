/**
 * ScoreSaber public API. Auth none.
 * GET https://scoresaber.com/api/player/{id}/full
 * GET https://scoresaber.com/api/player/{id}/scores?sort=top&limit=8
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  SCORESABER_ACCEPT,
  SCORESABER_MAX_BYTES,
  SCORESABER_ORIGIN,
  SCORESABER_REDIRECT,
  SCORESABER_TIMEOUT_MS,
  SCORESABER_USER_AGENT,
} from "../../../core/src/catalog/scoresaber.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertScoresaberActionToken,
  scoresaberAuthorizationHeader,
  scoresaberRequiresAuthorization,
} from "./auth.js";
import {
  parseScoresaberPlayer,
  parseScoresaberScores,
  type ScoresaberDump,
  type ScoresaberScore,
} from "./payload.js";
import { normalizeScoresaberId } from "./user.js";

export { SCORESABER_MAX_BYTES, SCORESABER_TIMEOUT_MS, SCORESABER_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(SCORESABER_ORIGIN).hostname;
const FULL_PATH = /^\/api\/player\/(\d{1,20})\/full$/;
const SCORES_PATH = /^\/api\/player\/(\d{1,20})\/scores$/;

export class ScoresaberClientError extends Error {
  override readonly name = "ScoresaberClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type ScoresaberFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type ScoresaberRunContext = {
  token?: string;
  fetch?: ScoresaberFetch;
};

const clients = new WeakMap<object, ScoresaberClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new ScoresaberClientError(
      "scoresaber: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedScoresaberUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new ScoresaberClientError(
      "scoresaber invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new ScoresaberClientError("scoresaber https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new ScoresaberClientError("scoresaber url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new ScoresaberClientError("scoresaber pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new ScoresaberClientError("scoresaber pinned url — fail_widget");
  }
  if (FULL_PATH.test(parsed.pathname)) {
    if ([...parsed.searchParams.keys()].length !== 0) {
      throw new ScoresaberClientError("scoresaber pinned query — fail_widget");
    }
  } else if (SCORES_PATH.test(parsed.pathname)) {
    const keys = [...parsed.searchParams.keys()].sort();
    if (
      keys.length !== 2 ||
      keys[0] !== "limit" ||
      keys[1] !== "sort" ||
      parsed.searchParams.get("limit") !== "8" ||
      parsed.searchParams.get("sort") !== "top"
    ) {
      throw new ScoresaberClientError("scoresaber pinned query — fail_widget");
    }
  } else {
    throw new ScoresaberClientError("scoresaber pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function scoresaberPlayerUrl(id: string): string {
  const url = new URL(`/api/player/${id}/full`, SCORESABER_ORIGIN);
  assertPinnedScoresaberUrl(url.href);
  return url.href;
}

export function scoresaberScoresUrl(id: string): string {
  const url = new URL(`/api/player/${id}/scores`, SCORESABER_ORIGIN);
  url.searchParams.set("sort", "top");
  url.searchParams.set("limit", "8");
  assertPinnedScoresaberUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyScoresaberHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedScoresaberClient(
  run: object,
  context: ScoresaberRunContext = {},
): ScoresaberClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new ScoresaberClient(context);
  clients.set(run, created);
  return created;
}

export function createScoresaberClient(
  context: ScoresaberRunContext = {},
): ScoresaberClient {
  return new ScoresaberClient(context);
}

export class ScoresaberClient {
  private readonly fetchImpl: ScoresaberFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<ScoresaberDump>>();

  constructor(context: ScoresaberRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertScoresaberActionToken(context.token);
    if (scoresaberRequiresAuthorization()) {
      throw new ScoresaberClientError("scoresaber auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<ScoresaberDump> {
    const playerId = normalizeScoresaberId(id);
    if (playerId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new ScoresaberClientError(
          empty
            ? "scoresaber empty id — fail_widget"
            : "scoresaber invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(playerId);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(playerId).catch((error: unknown) => {
      this.dumpCache.delete(playerId);
      throw error;
    });
    this.dumpCache.set(playerId, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<ScoresaberDump> {
    const player = parseScoresaberPlayer(
      await this.requestJson(scoresaberPlayerUrl(id)),
    );
    if (player == null) {
      throw new ScoresaberClientError("scoresaber empty id — fail_widget");
    }
    const scores = parseScoresaberScores(
      await this.requestJson(scoresaberScoresUrl(id)),
    );
    if (scores == null) {
      throw new ScoresaberClientError("scoresaber scores failed — fail_widget");
    }
    return { player, scores };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedScoresaberUrl(url);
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
        Accept: SCORESABER_ACCEPT,
        "User-Agent": SCORESABER_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: SCORESABER_ACCEPT,
      "User-Agent": SCORESABER_USER_AGENT,
      ...scoresaberAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new ScoresaberClientError(
        "scoresaber must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: SCORESABER_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(SCORESABER_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof ScoresaberClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new ScoresaberClientError(
          "scoresaber redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new ScoresaberClientError(
          "scoresaber timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new ScoresaberClientError(
        "scoresaber request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyScoresaberHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new ScoresaberClientError(
        `scoresaber HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new ScoresaberClientError(
        "scoresaber invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > SCORESABER_MAX_BYTES) {
      await response.body?.cancel();
      throw new ScoresaberClientError(
        "scoresaber body exceeds 1 MiB — fail_widget",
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
      if (total > SCORESABER_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new ScoresaberClientError(
          "scoresaber body exceeds 1 MiB — fail_widget",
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

export type { ScoresaberDump, ScoresaberScore };
