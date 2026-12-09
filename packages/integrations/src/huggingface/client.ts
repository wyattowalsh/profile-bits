/**
 * Hugging Face public API. Auth none.
 * GET https://huggingface.co/api/models?author={author}&limit=20
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  HUGGINGFACE_MAX_BYTES,
  HUGGINGFACE_MODELS_PATH,
  HUGGINGFACE_ORIGIN,
  HUGGINGFACE_REDIRECT,
  HUGGINGFACE_TIMEOUT_MS,
  HUGGINGFACE_USER_AGENT,
} from "../../../core/src/catalog/huggingface.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertHuggingfaceActionToken,
  huggingfaceAuthorizationHeader,
  huggingfaceRequiresAuthorization,
} from "./auth.js";
import { type HuggingfaceDump, parseHuggingfaceModels } from "./payload.js";

export {
  HUGGINGFACE_MAX_BYTES,
  HUGGINGFACE_TIMEOUT_MS,
  HUGGINGFACE_USER_AGENT,
};

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(HUGGINGFACE_ORIGIN).hostname;
const AUTHOR = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,63})$/;

export class HuggingfaceClientError extends Error {
  override readonly name = "HuggingfaceClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type HuggingfaceFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type HuggingfaceRunContext = {
  token?: string;
  fetch?: HuggingfaceFetch;
};

const clients = new WeakMap<object, HuggingfaceClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new HuggingfaceClientError(
      "huggingface: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeHuggingfaceAuthor(author: string): string | undefined {
  const trimmed = author.trim();
  if (!AUTHOR.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function assertPinnedHuggingfaceUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new HuggingfaceClientError(
      "huggingface invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new HuggingfaceClientError("huggingface https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new HuggingfaceClientError("huggingface url userinfo — fail_widget");
  }
  if (
    parsed.hostname !== PINNED_HOST ||
    parsed.port !== "" ||
    parsed.hash !== ""
  ) {
    throw new HuggingfaceClientError("huggingface pinned host — fail_widget");
  }
  if (parsed.pathname !== HUGGINGFACE_MODELS_PATH) {
    throw new HuggingfaceClientError("huggingface pinned path — fail_widget");
  }
  const keys = [...parsed.searchParams.keys()];
  if (
    keys.length !== 2 ||
    keys[0] !== "author" ||
    keys[1] !== "limit" ||
    parsed.searchParams.get("limit") !== "20" ||
    (parsed.searchParams.get("author") ?? "").trim() === ""
  ) {
    throw new HuggingfaceClientError("huggingface pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function huggingfaceModelsUrl(author: string): string {
  const url = new URL(HUGGINGFACE_MODELS_PATH, HUGGINGFACE_ORIGIN);
  url.searchParams.set("author", author);
  url.searchParams.set("limit", "20");
  assertPinnedHuggingfaceUrl(url.href);
  return url.href;
}

export function classifyHuggingfaceHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedHuggingfaceClient(
  run: object,
  context: HuggingfaceRunContext = {},
): HuggingfaceClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new HuggingfaceClient(context);
  clients.set(run, created);
  return created;
}

export function createHuggingfaceClient(
  context: HuggingfaceRunContext = {},
): HuggingfaceClient {
  return new HuggingfaceClient(context);
}

export class HuggingfaceClient {
  private readonly fetchImpl: HuggingfaceFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<HuggingfaceDump>>();

  constructor(context: HuggingfaceRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertHuggingfaceActionToken(context.token);
    if (huggingfaceRequiresAuthorization()) {
      throw new HuggingfaceClientError("huggingface auth none — fail_widget");
    }
  }

  fetchDump(author: string): Promise<HuggingfaceDump> {
    const name = normalizeHuggingfaceAuthor(author);
    if (name === undefined) {
      const empty = author.trim().length < 1;
      return Promise.reject(
        new HuggingfaceClientError(
          empty
            ? "huggingface empty author — fail_widget"
            : "huggingface invalid author — fail_widget",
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

  private async loadDump(author: string): Promise<HuggingfaceDump> {
    const body = await this.requestJson(huggingfaceModelsUrl(author));
    const dump = parseHuggingfaceModels(body, author);
    if (dump == null) {
      throw new HuggingfaceClientError(
        "huggingface models failed — fail_widget",
      );
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedHuggingfaceUrl(url);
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
        "User-Agent": HUGGINGFACE_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers = requestHeaders();
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: HUGGINGFACE_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(HUGGINGFACE_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw wrapTransport(cause);
    }
    if (classifyHuggingfaceHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new HuggingfaceClientError(
        `huggingface HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new HuggingfaceClientError(
        "huggingface invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function requestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": HUGGINGFACE_USER_AGENT,
    ...huggingfaceAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new HuggingfaceClientError(
      "huggingface must not send Authorization — fail_widget",
    );
  }
  return headers;
}

function wrapTransport(cause: unknown): HuggingfaceClientError {
  if (cause instanceof HuggingfaceClientError) {
    return cause;
  }
  if (
    cause instanceof Error &&
    cause.message.toLowerCase().includes("redirect")
  ) {
    return new HuggingfaceClientError(
      "huggingface redirect — fail_widget",
      undefined,
      { cause },
    );
  }
  if (
    cause instanceof Error &&
    (cause.name === "TimeoutError" ||
      cause.name === "AbortError" ||
      cause.message.toLowerCase().includes("timeout") ||
      cause.message.toLowerCase().includes("aborted"))
  ) {
    return new HuggingfaceClientError(
      "huggingface timeout — fail_widget",
      undefined,
      { cause },
    );
  }
  return new HuggingfaceClientError(
    "huggingface request failed — fail_widget",
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > HUGGINGFACE_MAX_BYTES) {
      await response.body?.cancel();
      throw new HuggingfaceClientError(
        "huggingface body exceeds 1 MiB — fail_widget",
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
      if (total > HUGGINGFACE_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new HuggingfaceClientError(
          "huggingface body exceeds 1 MiB — fail_widget",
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

export type { HuggingfaceDump };
