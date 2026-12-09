/**
 * Exercism public API. Auth none.
 * GET https://exercism.org/api/v2/profiles/{user}
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  EXERCISM_ACCEPT,
  EXERCISM_MAX_BYTES,
  EXERCISM_ORIGIN,
  EXERCISM_REDIRECT,
  EXERCISM_TIMEOUT_MS,
  EXERCISM_USER_AGENT,
} from "../../../core/src/catalog/exercism.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertExercismActionToken,
  exercismAuthorizationHeader,
  exercismRequiresAuthorization,
} from "./auth.js";
import { type ExercismDump, parseExercismProfile } from "./payload.js";
import { EXERCISM_USER, normalizeExercismUser } from "./user.js";

export { EXERCISM_MAX_BYTES, EXERCISM_TIMEOUT_MS, EXERCISM_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(EXERCISM_ORIGIN).hostname;
const PROFILE_PATH = /^\/api\/v2\/profiles\/([A-Za-z0-9_-]{1,40})$/;

export class ExercismClientError extends Error {
  override readonly name = "ExercismClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type ExercismFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type ExercismRunContext = {
  token?: string;
  fetch?: ExercismFetch;
};

const clients = new WeakMap<object, ExercismClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new ExercismClientError(
      "exercism: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedExercismUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new ExercismClientError(
      "exercism invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new ExercismClientError("exercism https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new ExercismClientError("exercism url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new ExercismClientError("exercism pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new ExercismClientError("exercism pinned url — fail_widget");
  }
  const match = PROFILE_PATH.exec(parsed.pathname);
  const user = match?.[1];
  if (user === undefined || !EXERCISM_USER.test(user)) {
    throw new ExercismClientError("exercism pinned path — fail_widget");
  }
  if ([...parsed.searchParams.keys()].length !== 0) {
    throw new ExercismClientError("exercism pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function exercismProfileUrl(user: string): string {
  const url = new URL(`/api/v2/profiles/${user}`, EXERCISM_ORIGIN);
  assertPinnedExercismUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyExercismHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedExercismClient(
  run: object,
  context: ExercismRunContext = {},
): ExercismClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new ExercismClient(context);
  clients.set(run, created);
  return created;
}

export function createExercismClient(
  context: ExercismRunContext = {},
): ExercismClient {
  return new ExercismClient(context);
}

export class ExercismClient {
  private readonly fetchImpl: ExercismFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<ExercismDump>>();

  constructor(context: ExercismRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertExercismActionToken(context.token);
    if (exercismRequiresAuthorization()) {
      throw new ExercismClientError("exercism auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<ExercismDump> {
    const handle = normalizeExercismUser(user);
    if (handle === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new ExercismClientError(
          empty
            ? "exercism empty user — fail_widget"
            : "exercism invalid user — fail_widget",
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

  private async loadDump(user: string): Promise<ExercismDump> {
    const dump = parseExercismProfile(
      await this.requestJson(exercismProfileUrl(user)),
    );
    if (dump == null) {
      throw new ExercismClientError("exercism empty user — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedExercismUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: EXERCISM_ACCEPT,
        "User-Agent": EXERCISM_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: EXERCISM_ACCEPT,
      "User-Agent": EXERCISM_USER_AGENT,
      ...exercismAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new ExercismClientError(
        "exercism must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: EXERCISM_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(EXERCISM_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof ExercismClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new ExercismClientError(
          "exercism redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new ExercismClientError(
          "exercism timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new ExercismClientError(
        "exercism request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyExercismHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new ExercismClientError(
        `exercism HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new ExercismClientError(
        "exercism invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > EXERCISM_MAX_BYTES) {
      await response.body?.cancel();
      throw new ExercismClientError(
        "exercism body exceeds 1 MiB — fail_widget",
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
      if (total > EXERCISM_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new ExercismClientError(
          "exercism body exceeds 1 MiB — fail_widget",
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

export type { ExercismDump };
