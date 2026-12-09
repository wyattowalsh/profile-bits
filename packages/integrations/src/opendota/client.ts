/**
 * OpenDota public API. Auth none.
 * GET https://api.opendota.com/api/players/{id}
 * GET https://api.opendota.com/api/players/{id}/heroes
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  OPENDOTA_ACCEPT,
  OPENDOTA_MAX_BYTES,
  OPENDOTA_ORIGIN,
  OPENDOTA_REDIRECT,
  OPENDOTA_TIMEOUT_MS,
  OPENDOTA_USER_AGENT,
} from "../../../core/src/catalog/opendota.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertOpendotaActionToken,
  opendotaAuthorizationHeader,
  opendotaRequiresAuthorization,
} from "./auth.js";
import {
  type OpendotaDump,
  type OpendotaHero,
  parseOpendotaHeroes,
  parseOpendotaPlayer,
} from "./payload.js";
import { normalizeOpendotaId } from "./user.js";

export { OPENDOTA_MAX_BYTES, OPENDOTA_TIMEOUT_MS, OPENDOTA_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(OPENDOTA_ORIGIN).hostname;
const PLAYER_PATH = /^\/api\/players\/(\d{1,12})$/;
const HEROES_PATH = /^\/api\/players\/(\d{1,12})\/heroes$/;

export class OpendotaClientError extends Error {
  override readonly name = "OpendotaClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type OpendotaFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type OpendotaRunContext = {
  token?: string;
  fetch?: OpendotaFetch;
};

const clients = new WeakMap<object, OpendotaClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new OpendotaClientError(
      "opendota: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedOpendotaUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new OpendotaClientError(
      "opendota invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new OpendotaClientError("opendota https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new OpendotaClientError("opendota url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new OpendotaClientError("opendota pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new OpendotaClientError("opendota pinned url — fail_widget");
  }
  if (
    !PLAYER_PATH.test(parsed.pathname) &&
    !HEROES_PATH.test(parsed.pathname)
  ) {
    throw new OpendotaClientError("opendota pinned path — fail_widget");
  }
  if ([...parsed.searchParams.keys()].length !== 0) {
    throw new OpendotaClientError("opendota pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function opendotaPlayerUrl(id: string): string {
  const url = new URL(`/api/players/${id}`, OPENDOTA_ORIGIN);
  assertPinnedOpendotaUrl(url.href);
  return url.href;
}

export function opendotaHeroesUrl(id: string): string {
  const url = new URL(`/api/players/${id}/heroes`, OPENDOTA_ORIGIN);
  assertPinnedOpendotaUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyOpendotaHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedOpendotaClient(
  run: object,
  context: OpendotaRunContext = {},
): OpendotaClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new OpendotaClient(context);
  clients.set(run, created);
  return created;
}

export function createOpendotaClient(
  context: OpendotaRunContext = {},
): OpendotaClient {
  return new OpendotaClient(context);
}

export class OpendotaClient {
  private readonly fetchImpl: OpendotaFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<OpendotaDump>>();

  constructor(context: OpendotaRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertOpendotaActionToken(context.token);
    if (opendotaRequiresAuthorization()) {
      throw new OpendotaClientError("opendota auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<OpendotaDump> {
    const account = normalizeOpendotaId(id);
    if (account === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new OpendotaClientError(
          empty
            ? "opendota empty id — fail_widget"
            : "opendota invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(account);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(account).catch((error: unknown) => {
      this.dumpCache.delete(account);
      throw error;
    });
    this.dumpCache.set(account, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<OpendotaDump> {
    const playerBody = await this.requestJson(opendotaPlayerUrl(id));
    const player = parseOpendotaPlayer(playerBody);
    if (player == null) {
      throw new OpendotaClientError("opendota empty id — fail_widget");
    }
    const heroesBody = await this.requestJson(opendotaHeroesUrl(id));
    const heroes = parseOpendotaHeroes(heroesBody);
    if (heroes == null) {
      throw new OpendotaClientError("opendota heroes failed — fail_widget");
    }
    return { player, heroes };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedOpendotaUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: OPENDOTA_ACCEPT,
        "User-Agent": OPENDOTA_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: OPENDOTA_ACCEPT,
      "User-Agent": OPENDOTA_USER_AGENT,
      ...opendotaAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new OpendotaClientError(
        "opendota must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: OPENDOTA_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(OPENDOTA_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof OpendotaClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new OpendotaClientError(
          "opendota redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new OpendotaClientError(
          "opendota timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new OpendotaClientError(
        "opendota request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyOpendotaHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new OpendotaClientError(
        `opendota HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new OpendotaClientError(
        "opendota invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > OPENDOTA_MAX_BYTES) {
      await response.body?.cancel();
      throw new OpendotaClientError(
        "opendota body exceeds 1 MiB — fail_widget",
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
      if (total > OPENDOTA_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new OpendotaClientError(
          "opendota body exceeds 1 MiB — fail_widget",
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

export type { OpendotaDump, OpendotaHero };
