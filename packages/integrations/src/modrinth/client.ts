/**
 * Modrinth public API. Auth none.
 * GET https://api.modrinth.com/v2/project/{id}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  MODRINTH_MAX_BYTES,
  MODRINTH_ORIGIN,
  MODRINTH_PROJECT_PREFIX,
  MODRINTH_REDIRECT,
  MODRINTH_TIMEOUT_MS,
  MODRINTH_USER_AGENT,
} from "../../../core/src/catalog/modrinth.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertModrinthActionToken,
  modrinthAuthorizationHeader,
  modrinthRequiresAuthorization,
} from "./auth.js";
import { normalizeModrinthPackage } from "./package.js";
import { type ModrinthDump, parseModrinthDump } from "./payload.js";

export { MODRINTH_MAX_BYTES, MODRINTH_TIMEOUT_MS, MODRINTH_USER_AGENT };

const PINNED_HOST = new URL(MODRINTH_ORIGIN).hostname;

export class ModrinthClientError extends Error {
  override readonly name = "ModrinthClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type ModrinthFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type ModrinthRunContext = {
  token?: string;
  fetch?: ModrinthFetch;
};

const clients = new WeakMap<object, ModrinthClient>();

export function modrinthProjectUrl(name: string): string {
  const url = new URL(
    `${MODRINTH_PROJECT_PREFIX}${encodeURIComponent(name)}`,
    MODRINTH_ORIGIN,
  );
  assertPinnedModrinthUrl(url.href);
  return url.href;
}

export function assertPinnedModrinthUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new ModrinthClientError(
      "modrinth invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new ModrinthClientError("modrinth https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new ModrinthClientError("modrinth url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new ModrinthClientError("modrinth pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new ModrinthClientError("modrinth pinned url — fail_widget");
  }
  if (parsed.search !== "" || !/^\/v2\/project\/[^/]+$/.test(parsed.pathname)) {
    throw new ModrinthClientError("modrinth pinned path — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyModrinthHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedModrinthClient(
  run: object,
  context: ModrinthRunContext = {},
): ModrinthClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new ModrinthClient(context);
  clients.set(run, created);
  return created;
}

export function createModrinthClient(
  context: ModrinthRunContext = {},
): ModrinthClient {
  return new ModrinthClient(context);
}

export class ModrinthClient {
  private readonly fetchImpl: ModrinthFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<ModrinthDump>>();

  constructor(context: ModrinthRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertModrinthActionToken(context.token);
    if (modrinthRequiresAuthorization()) {
      throw new ModrinthClientError("modrinth auth none — fail_widget");
    }
  }

  fetchDump(identity: string): Promise<ModrinthDump> {
    const trimmed = identity.trim();
    const normalized = normalizeModrinthPackage(identity);
    if (normalized === undefined) {
      return Promise.reject(
        new ModrinthClientError(
          trimmed.length < 1
            ? "modrinth empty package — fail_widget"
            : "modrinth invalid package — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(normalized);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(normalized).catch((error: unknown) => {
      this.dumpCache.delete(normalized);
      throw error;
    });
    this.dumpCache.set(normalized, pending);
    return pending;
  }

  private async loadDump(identity: string): Promise<ModrinthDump> {
    const body = await this.requestJson(modrinthProjectUrl(identity));
    const dump = parseModrinthDump(body, identity);
    if (dump == null) {
      throw new ModrinthClientError("modrinth invalid dump — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedModrinthUrl(url);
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
        "User-Agent": MODRINTH_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": MODRINTH_USER_AGENT,
      ...modrinthAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new ModrinthClientError(
        "modrinth must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: MODRINTH_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(MODRINTH_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof ModrinthClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new ModrinthClientError(
          "modrinth redirect — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      if (isTimeoutError(cause)) {
        throw new ModrinthClientError(
          "modrinth timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new ModrinthClientError(
        "modrinth request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyModrinthHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new ModrinthClientError(
        `modrinth HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new ModrinthClientError(
        "modrinth invalid json — fail_widget",
        response.status,
        {
          cause,
        },
      );
    }
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > MODRINTH_MAX_BYTES) {
      await response.body?.cancel();
      throw new ModrinthClientError(
        "modrinth body exceeds 1 MiB — fail_widget",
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
      if (total > MODRINTH_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new ModrinthClientError(
          "modrinth body exceeds 1 MiB — fail_widget",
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

export type { ModrinthDump };
