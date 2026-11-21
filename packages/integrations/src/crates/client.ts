/**
 * crates.io API v1. Auth none. GET /api/v1/crates/{crate}.
 * User-Agent profile-bits. 10s abort, 1 MiB cap, redirect: "error".
 * 404 / 401 / 403 / 429 are fail_widget (403 and 429 are not classifyHttp backoff).
 */
import {
  CRATES_CRATES_URL,
  CRATES_MAX_BYTES,
  CRATES_REDIRECT,
  CRATES_TIMEOUT_MS,
} from "../../../core/src/catalog/crates.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import { cratesAuthorizationHeader } from "./auth.js";
import { normalizeCrateName } from "./crate.js";
import { type CratesDump, parseCratesDump } from "./payload.js";

export const CRATES_USER_AGENT = "profile-bits";

export class CratesClientError extends Error {
  override readonly name = "CratesClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type CratesFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CreateCratesClientInput = {
  fetch?: CratesFetch;
};

export type CratesClient = {
  fetchDump: (crateName: string) => Promise<CratesDump>;
};

const clients = new WeakMap<object, CratesClient>();

export function getSharedCratesClient(
  run: object,
  input: CreateCratesClientInput = {},
): CratesClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = createCratesClient(input);
  clients.set(run, created);
  return created;
}

export function cratesCrateUrl(crateName: string): string {
  return `${CRATES_CRATES_URL}${encodeURIComponent(crateName)}`;
}

export function assertPinnedCratesUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new CratesClientError("crates invalid url — fail_widget", undefined, {
      cause,
    });
  }
  if (parsed.protocol !== "https:") {
    throw new CratesClientError("crates https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CratesClientError("crates url userinfo — fail_widget");
  }
  if (parsed.hostname !== "crates.io" || parsed.port !== "") {
    throw new CratesClientError("crates pinned host — fail_widget");
  }
  if (!/^\/api\/v1\/crates\/[^/]+$/.test(parsed.pathname)) {
    throw new CratesClientError("crates pinned path — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new CratesClientError("crates pinned url — fail_widget");
  }
  return parsed;
}

/** Non-2xx fails the widget, including 404, 401, 403, and 429. */
export function classifyCratesHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function createCratesClient(
  input: CreateCratesClientInput = {},
): CratesClient {
  const fetchImpl = input.fetch ?? globalThis.fetch;
  const cache = new RequestCache();

  async function getJson(url: string): Promise<Record<string, unknown>> {
    const parsed = assertPinnedCratesUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": CRATES_USER_AGENT,
      },
    };
    return cache.get(parts, () => sendJson(fetchImpl, parsed.href));
  }

  return {
    async fetchDump(crateName: string): Promise<CratesDump> {
      const name = normalizeCrateName(crateName);
      if (name === undefined) {
        throw new CratesClientError("crates invalid package — fail_widget");
      }
      const body = await getJson(cratesCrateUrl(name));
      const dump = parseCratesDump(body);
      if (dump == null) {
        throw new CratesClientError("crates invalid dump — fail_widget");
      }
      return dump;
    },
  };
}

async function sendJson(
  fetchImpl: CratesFetch,
  url: string,
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": CRATES_USER_AGENT,
    ...cratesAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new CratesClientError(
      "crates must not send Authorization — fail_widget",
    );
  }
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      redirect: CRATES_REDIRECT,
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(CRATES_TIMEOUT_MS),
    });
  } catch (cause: unknown) {
    if (cause instanceof CratesClientError) {
      throw cause;
    }
    if (isRedirectFetchError(cause)) {
      throw new CratesClientError("crates redirect — fail_widget", undefined, {
        cause,
      });
    }
    if (isTimeoutError(cause)) {
      throw new CratesClientError("crates timeout — fail_widget", undefined, {
        cause,
      });
    }
    throw new CratesClientError(
      "crates request failed — fail_widget",
      undefined,
      { cause },
    );
  }
  const outcome = classifyCratesHttp(response.status);
  if (outcome !== "render") {
    await response.body?.cancel();
    throw new CratesClientError(
      `crates HTTP ${response.status} — fail_widget`,
      response.status,
    );
  }
  const body = await readCappedBody(response);
  let parsed: unknown;
  try {
    parsed = JSON.parse(body) as unknown;
  } catch (cause: unknown) {
    throw new CratesClientError(
      "crates invalid json — fail_widget",
      response.status,
      { cause },
    );
  }
  if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CratesClientError(
      "crates json object required — fail_widget",
      response.status,
    );
  }
  return parsed as Record<string, unknown>;
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > CRATES_MAX_BYTES) {
      await response.body?.cancel();
      throw new CratesClientError("body exceeds 1 MiB — fail_widget");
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
      if (total > CRATES_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new CratesClientError("body exceeds 1 MiB — fail_widget");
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
