/**
 * Codeberg public API. Auth optional: a missing token still fetches.
 * GET https://codeberg.org/api/v1/users/{user}
 * GET https://codeberg.org/api/v1/users/{user}/repos?limit=6
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget.
 */

import {
  CODEBERG_MAX_BYTES,
  CODEBERG_ORIGIN,
  CODEBERG_REDIRECT,
  CODEBERG_TIMEOUT_MS,
  CODEBERG_USER_AGENT,
  CODEBERG_USERS_PATH,
} from "../../../core/src/catalog/codeberg.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertCodebergActionToken,
  codebergAuthMode,
  codebergAuthorizationHeader,
  codebergRequiresAuthorization,
  codebergToken,
} from "./auth.js";
import {
  type CodebergDump,
  parseCodebergRepos,
  parseCodebergUser,
} from "./payload.js";

export { CODEBERG_MAX_BYTES, CODEBERG_TIMEOUT_MS, CODEBERG_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(CODEBERG_ORIGIN).hostname;
const USER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,38}$/;

export class CodebergClientError extends Error {
  override readonly name = "CodebergClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type CodebergFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type CodebergRunContext = {
  token?: string;
  fetch?: CodebergFetch;
};

const clients = new WeakMap<object, CodebergClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new CodebergClientError(
      "codeberg: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeCodebergUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function redactCodebergToken(message: string, token?: string): string {
  if (token === undefined || token.length < 1 || !message.includes(token)) {
    return message;
  }
  return message.split(token).join("[redacted]");
}

export function assertPinnedCodebergUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new CodebergClientError(
      "codeberg invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new CodebergClientError("codeberg https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CodebergClientError("codeberg url userinfo — fail_widget");
  }
  if (
    parsed.hostname !== PINNED_HOST ||
    parsed.port !== "" ||
    parsed.hash !== ""
  ) {
    throw new CodebergClientError("codeberg pinned host — fail_widget");
  }
  const userPath = new RegExp(`^${CODEBERG_USERS_PATH}/[A-Za-z0-9._-]+$`);
  const reposPath = new RegExp(
    `^${CODEBERG_USERS_PATH}/[A-Za-z0-9._-]+/repos$`,
  );
  if (userPath.test(parsed.pathname)) {
    if (parsed.search !== "") {
      throw new CodebergClientError("codeberg pinned query — fail_widget");
    }
  } else if (reposPath.test(parsed.pathname)) {
    if (
      [...parsed.searchParams.keys()].join(",") !== "limit" ||
      parsed.searchParams.get("limit") !== "6"
    ) {
      throw new CodebergClientError("codeberg pinned query — fail_widget");
    }
  } else {
    throw new CodebergClientError("codeberg pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function codebergUserUrl(user: string): string {
  const url = new URL(
    `${CODEBERG_USERS_PATH}/${encodeURIComponent(user)}`,
    CODEBERG_ORIGIN,
  );
  assertPinnedCodebergUrl(url.href);
  return url.href;
}

export function codebergReposUrl(user: string): string {
  const url = new URL(
    `${CODEBERG_USERS_PATH}/${encodeURIComponent(user)}/repos`,
    CODEBERG_ORIGIN,
  );
  url.searchParams.set("limit", "6");
  assertPinnedCodebergUrl(url.href);
  return url.href;
}

export function classifyCodebergHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedCodebergClient(
  run: object,
  context: CodebergRunContext = {},
): CodebergClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new CodebergClient(context);
  clients.set(run, created);
  return created;
}

export function createCodebergClient(
  context: CodebergRunContext = {},
): CodebergClient {
  return new CodebergClient(context);
}

export class CodebergClient {
  private readonly fetchImpl: CodebergFetch;
  private readonly token: string | undefined;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<CodebergDump>>();

  constructor(context: CodebergRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    this.token = codebergToken(context.token);
    assertCodebergActionToken(context.token);
    if (codebergRequiresAuthorization()) {
      throw new CodebergClientError("codeberg optional auth — fail_widget");
    }
  }

  fetchDump(user: string): Promise<CodebergDump> {
    const name = normalizeCodebergUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new CodebergClientError(
          empty
            ? "codeberg empty user — fail_widget"
            : "codeberg invalid user — fail_widget",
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

  private async loadDump(user: string): Promise<CodebergDump> {
    const userBody = await this.requestJson(codebergUserUrl(user));
    const account = parseCodebergUser(userBody);
    if (account == null) {
      throw new CodebergClientError("codeberg empty user — fail_widget");
    }
    const reposBody = await this.requestJson(codebergReposUrl(user));
    const repos = parseCodebergRepos(reposBody);
    if (repos == null) {
      throw new CodebergClientError("codeberg repos failed — fail_widget");
    }
    const dump: CodebergDump = { login: account.login, repos };
    if (account.stars !== undefined) {
      dump.stars = account.stars;
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedCodebergUrl(url);
    const params: Record<string, string> = {};
    for (const [key, value] of parsed.searchParams) {
      params[key] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: codebergAuthMode(this.token),
      headers: {
        Accept: "application/json",
        "User-Agent": CODEBERG_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": CODEBERG_USER_AGENT,
      ...codebergAuthorizationHeader(this.token),
    };
    if (headers.Authorization === "") {
      throw new CodebergClientError(
        "codeberg must not send an empty Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: CODEBERG_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(CODEBERG_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw this.wrapTransport(cause);
    }
    if (classifyCodebergHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new CodebergClientError(
        `codeberg HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new CodebergClientError(
        "codeberg invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }

  private wrapTransport(cause: unknown): CodebergClientError {
    if (cause instanceof CodebergClientError) {
      return cause;
    }
    const raw =
      cause instanceof Error ? cause.message : "codeberg request failed";
    const message = redactCodebergToken(raw, this.token);
    if (message.toLowerCase().includes("redirect")) {
      return new CodebergClientError(
        "codeberg redirect — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (
      cause instanceof Error &&
      (cause.name === "TimeoutError" ||
        message.toLowerCase().includes("timeout") ||
        message.toLowerCase().includes("aborted"))
    ) {
      return new CodebergClientError(
        "codeberg timeout — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    return new CodebergClientError(
      redactCodebergToken("codeberg request failed — fail_widget", this.token),
      undefined,
      { cause },
    );
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > CODEBERG_MAX_BYTES) {
      await response.body?.cancel();
      throw new CodebergClientError(
        "codeberg body exceeds 1 MiB — fail_widget",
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
      if (total > CODEBERG_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new CodebergClientError(
          "codeberg body exceeds 1 MiB — fail_widget",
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

export type { CodebergDump };
