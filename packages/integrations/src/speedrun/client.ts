/**
 * Speedrun.com public API. Auth none.
 * GET https://www.speedrun.com/api/v1/users?lookup={user}
 * GET https://www.speedrun.com/api/v1/users/{id}/personal-bests
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 * Personal bests stay on www.speedrun.com. No second host.
 */

import {
  SPEEDRUN_ACCEPT,
  SPEEDRUN_MAX_BYTES,
  SPEEDRUN_ORIGIN,
  SPEEDRUN_REDIRECT,
  SPEEDRUN_TIMEOUT_MS,
  SPEEDRUN_USER_AGENT,
} from "../../../core/src/catalog/speedrun.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertSpeedrunActionToken,
  speedrunAuthorizationHeader,
  speedrunRequiresAuthorization,
} from "./auth.js";
import {
  parseSpeedrunLookup,
  parseSpeedrunPbs,
  type SpeedrunDump,
  type SpeedrunPb,
} from "./payload.js";
import { normalizeSpeedrunUser } from "./user.js";

export { SPEEDRUN_MAX_BYTES, SPEEDRUN_TIMEOUT_MS, SPEEDRUN_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(SPEEDRUN_ORIGIN).hostname;
const LOOKUP_PATH = "/api/v1/users";
const PBS_PATH = /^\/api\/v1\/users\/[A-Za-z0-9]{1,24}\/personal-bests$/;

export class SpeedrunClientError extends Error {
  override readonly name = "SpeedrunClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type SpeedrunFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type SpeedrunRunContext = {
  token?: string;
  fetch?: SpeedrunFetch;
};

const clients = new WeakMap<object, SpeedrunClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new SpeedrunClientError(
      "speedrun: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedSpeedrunUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new SpeedrunClientError(
      "speedrun invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new SpeedrunClientError("speedrun https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SpeedrunClientError("speedrun url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new SpeedrunClientError("speedrun pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new SpeedrunClientError("speedrun pinned url — fail_widget");
  }
  if (parsed.pathname === LOOKUP_PATH) {
    const keys = [...parsed.searchParams.keys()];
    const values = parsed.searchParams.getAll("lookup");
    const value = values[0];
    if (keys.length !== 1 || keys[0] !== "lookup" || values.length !== 1) {
      throw new SpeedrunClientError("speedrun pinned query — fail_widget");
    }
    if (value == null || value.trim() === "") {
      throw new SpeedrunClientError("speedrun empty user — fail_widget");
    }
  } else if (PBS_PATH.test(parsed.pathname)) {
    const keys = [...parsed.searchParams.keys()];
    if (
      keys.length !== 1 ||
      keys[0] !== "embed" ||
      parsed.searchParams.get("embed") !== "game,category"
    ) {
      throw new SpeedrunClientError("speedrun pinned query — fail_widget");
    }
  } else {
    throw new SpeedrunClientError("speedrun pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function speedrunLookupUrl(user: string): string {
  const url = new URL(LOOKUP_PATH, SPEEDRUN_ORIGIN);
  url.searchParams.set("lookup", user);
  assertPinnedSpeedrunUrl(url.href);
  return url.href;
}

export function speedrunPbsUrl(id: string): string {
  const url = new URL(
    `/api/v1/users/${id}/personal-bests`,
    SPEEDRUN_ORIGIN,
  );
  url.searchParams.set("embed", "game,category");
  assertPinnedSpeedrunUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifySpeedrunHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedSpeedrunClient(
  run: object,
  context: SpeedrunRunContext = {},
): SpeedrunClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new SpeedrunClient(context);
  clients.set(run, created);
  return created;
}

export function createSpeedrunClient(
  context: SpeedrunRunContext = {},
): SpeedrunClient {
  return new SpeedrunClient(context);
}

export class SpeedrunClient {
  private readonly fetchImpl: SpeedrunFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<SpeedrunDump>>();

  constructor(context: SpeedrunRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertSpeedrunActionToken(context.token);
    if (speedrunRequiresAuthorization()) {
      throw new SpeedrunClientError("speedrun auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<SpeedrunDump> {
    const name = normalizeSpeedrunUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new SpeedrunClientError(
          empty
            ? "speedrun empty user — fail_widget"
            : "speedrun invalid user — fail_widget",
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

  private async loadDump(user: string): Promise<SpeedrunDump> {
    const lookup = await this.requestJson(speedrunLookupUrl(user));
    const found = parseSpeedrunLookup(lookup);
    if (found == null) {
      throw new SpeedrunClientError("speedrun empty user — fail_widget");
    }
    const pbsRaw = await this.requestJson(speedrunPbsUrl(found.id));
    const pbs = parseSpeedrunPbs(pbsRaw);
    if (pbs == null) {
      throw new SpeedrunClientError("speedrun pbs failed — fail_widget");
    }
    return { user: found, pbs };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedSpeedrunUrl(url);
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
        Accept: SPEEDRUN_ACCEPT,
        "User-Agent": SPEEDRUN_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: SPEEDRUN_ACCEPT,
      "User-Agent": SPEEDRUN_USER_AGENT,
      ...speedrunAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new SpeedrunClientError(
        "speedrun must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: SPEEDRUN_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(SPEEDRUN_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof SpeedrunClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new SpeedrunClientError(
          "speedrun redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new SpeedrunClientError(
          "speedrun timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new SpeedrunClientError(
        "speedrun request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifySpeedrunHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new SpeedrunClientError(
        `speedrun HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new SpeedrunClientError(
        "speedrun invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > SPEEDRUN_MAX_BYTES) {
      await response.body?.cancel();
      throw new SpeedrunClientError(
        "speedrun body exceeds 1 MiB — fail_widget",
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
      if (total > SPEEDRUN_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new SpeedrunClientError(
          "speedrun body exceeds 1 MiB — fail_widget",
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

export type { SpeedrunDump, SpeedrunPb };
