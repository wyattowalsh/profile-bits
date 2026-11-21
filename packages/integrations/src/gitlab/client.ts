/**
 * GitLab API. Auth optional. SSRF-checked host, default gitlab.com.
 * GET https://{host}/api/v4/users?username={user}
 * GET https://{host}/api/v4/users/{id}/projects
 * GET https://{host}/api/v4/users/{id}/events
 * Missing token still fetches with no Authorization.
 * redirect: "manual", https, public unicast, hop cap 5. No live DNS.
 */
import {
  GITLAB_DEFAULT_HOST,
  GITLAB_MAX_BYTES,
  GITLAB_REDIRECT,
  GITLAB_TIMEOUT_MS,
  GITLAB_USER_AGENT,
  GITLAB_USERS_PATH,
} from "../../../core/src/catalog/gitlab.ts";
import { lookup as dnsLookup } from "node:dns/promises";
import { RequestCache, restCacheKey, type RestCacheParts } from "../cache.js";
import {
  assertSafeHttpUrl,
  HTTP_MAX_REDIRECTS,
  HttpSsrfError,
  type HttpLookup,
  resolveValidatedAddresses,
} from "../http/ssrf.js";
import { gitlabPrivateTokenHeader } from "./auth.js";
import {
  type GitlabDump,
  parseGitlabEvents,
  parseGitlabProjects,
  parseGitlabUsers,
} from "./payload.js";

export { GITLAB_MAX_BYTES, GITLAB_TIMEOUT_MS, GITLAB_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const GITLAB_HOSTNAME = /^[a-z0-9.-]+$/;

function defaultGitlabLookup(
  hostname: string,
  options: { all: true },
): Promise<readonly { address: string; family: number }[]> {
  return dnsLookup(hostname, options);
}
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class GitlabClientError extends Error {
  override readonly name = "GitlabClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type GitlabFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type GitlabRunContext = {
  token?: string | null;
  fetch?: GitlabFetch;
  lookup?: HttpLookup;
  host?: string;
};

const clients = new WeakMap<object, GitlabClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new GitlabClientError(
      "gitlab: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeGitlabUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!/^[A-Za-z0-9_.-]{1,64}$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function normalizeGitlabHost(host?: string): string | undefined {
  const value = (host ?? GITLAB_DEFAULT_HOST).trim().toLowerCase();
  if (
    value.length < 1 ||
    value.includes("://") ||
    value.includes("/") ||
    value.includes(":") ||
    value.includes("@")
  ) {
    return undefined;
  }
  if (!GITLAB_HOSTNAME.test(value)) {
    return undefined;
  }
  return value;
}

export function gitlabUsersUrl(host: string, user: string): string {
  const url = new URL(GITLAB_USERS_PATH, `https://${host}`);
  url.searchParams.set("username", user);
  assertGitlabApiUrl(url.href, host);
  return url.href;
}

export function gitlabProjectsUrl(host: string, id: number): string {
  const url = new URL(`/api/v4/users/${String(id)}/projects`, `https://${host}`);
  assertGitlabApiUrl(url.href, host);
  return url.href;
}

export function gitlabEventsUrl(host: string, id: number): string {
  const url = new URL(`/api/v4/users/${String(id)}/events`, `https://${host}`);
  assertGitlabApiUrl(url.href, host);
  return url.href;
}

export function assertGitlabApiUrl(urlString: string, host: string): URL {
  let parsed: URL;
  try {
    parsed = assertSafeHttpUrl(urlString);
  } catch (cause: unknown) {
    throw wrapGitlabCause(cause);
  }
  if (parsed.hostname !== host || parsed.port !== "") {
    throw new GitlabClientError("gitlab pinned host — fail_widget");
  }
  if (!parsed.pathname.startsWith("/api/v4/")) {
    throw new GitlabClientError("gitlab pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function classifyGitlabHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedGitlabClient(
  run: object,
  context: GitlabRunContext = {},
): GitlabClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new GitlabClient(context);
  clients.set(run, created);
  return created;
}

export function createGitlabClient(
  context: GitlabRunContext = {},
): GitlabClient {
  return new GitlabClient(context);
}

export class GitlabClient {
  private readonly fetchImpl: GitlabFetch;
  private readonly lookup: HttpLookup;
  private readonly token: string;
  private readonly host: string;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<GitlabDump>>();

  constructor(context: GitlabRunContext = {}) {
    const host = normalizeGitlabHost(context.host);
    if (host === undefined) {
      throw new GitlabClientError("gitlab invalid host — fail_widget");
    }
    this.host = host;
    this.token = context.token?.trim() ?? "";
    this.lookup = context.lookup ?? defaultGitlabLookup;
    this.fetchImpl = context.fetch ?? globalThis.fetch;
  }

  fetchDump(user: string): Promise<GitlabDump> {
    const username = normalizeGitlabUser(user);
    if (username === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new GitlabClientError(
          empty
            ? "gitlab empty user — fail_widget"
            : "gitlab invalid user — fail_widget",
        ),
      );
    }
    const cacheId = `${this.host}\n${username}`;
    const hit = this.dumpCache.get(cacheId);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(username).catch((error: unknown) => {
      this.dumpCache.delete(cacheId);
      throw error;
    });
    this.dumpCache.set(cacheId, pending);
    return pending;
  }

  private async loadDump(user: string): Promise<GitlabDump> {
    const users = await this.requestJson(gitlabUsersUrl(this.host, user));
    const identity = parseGitlabUsers(users);
    if (identity == null) {
      throw new GitlabClientError("gitlab empty user — fail_widget");
    }
    const projects = parseGitlabProjects(
      await this.requestJson(gitlabProjectsUrl(this.host, identity.id)),
    );
    if (projects == null) {
      throw new GitlabClientError("gitlab projects failed — fail_widget");
    }
    const events = parseGitlabEvents(
      await this.requestJson(gitlabEventsUrl(this.host, identity.id)),
    );
    if (events == null) {
      throw new GitlabClientError("gitlab events failed — fail_widget");
    }
    return { user: identity, projects, events };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertGitlabApiUrl(url, this.host);
    const params: Record<string, string> = {};
    for (const [name, value] of parsed.searchParams) {
      params[name] = value;
    }
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params,
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": GITLAB_USER_AGENT,
      },
    };
    const key = restCacheKey(parts);
    if (this.token !== "" && key.includes(this.token)) {
      throw new GitlabClientError(
        "gitlab cache key must omit the token — fail_widget",
      );
    }
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    const lookup = this.lookup;
    assertNotRestLanguages(url);
    let current = assertGitlabApiUrl(url, this.host);
    let redirects = 0;
    let sendAuth = this.token !== "";
    const signal = AbortSignal.timeout(GITLAB_TIMEOUT_MS);
    try {
      for (;;) {
        await resolveValidatedAddresses(current, lookup);
        const headers: Record<string, string> = {
          Accept: "application/json",
          "User-Agent": GITLAB_USER_AGENT,
          ...gitlabPrivateTokenHeader(sendAuth ? this.token : undefined),
        };
        const response = await this.fetchImpl(current.href, {
          method: "GET",
          headers,
          redirect: GITLAB_REDIRECT,
          cache: "no-store",
          signal,
        });
        if (REDIRECT_STATUSES.has(response.status)) {
          await response.body?.cancel();
          redirects += 1;
          if (redirects > HTTP_MAX_REDIRECTS) {
            throw new GitlabClientError(
              "gitlab too many redirects — fail_widget",
              response.status,
            );
          }
          const location = response.headers.get("location");
          if (location == null || location.trim() === "") {
            throw new GitlabClientError(
              "gitlab redirect missing location — fail_widget",
              response.status,
            );
          }
          const next = assertSafeHttpUrl(new URL(location, current).href);
          if (next.origin !== current.origin) {
            sendAuth = false;
          }
          current = next;
          continue;
        }
        if (classifyGitlabHttp(response.status) !== "render") {
          await response.body?.cancel();
          throw new GitlabClientError(
            `gitlab HTTP ${response.status} — fail_widget`,
            response.status,
          );
        }
        const body = await readCappedBody(response);
        return JSON.parse(body) as unknown;
      }
    } catch (cause: unknown) {
      if (cause instanceof GitlabClientError) {
        throw cause;
      }
      if (cause instanceof SyntaxError) {
        throw new GitlabClientError("gitlab invalid json — fail_widget", undefined, {
          cause,
        });
      }
      throw wrapGitlabCause(cause);
    }
  }
}

function wrapGitlabCause(cause: unknown): GitlabClientError {
  if (cause instanceof GitlabClientError) {
    return cause;
  }
  if (cause instanceof HttpSsrfError) {
    return new GitlabClientError(`gitlab ${cause.message} — fail_widget`, undefined, {
      cause,
    });
  }
  if (isTimeoutError(cause)) {
    return new GitlabClientError("gitlab timeout — fail_widget", undefined, {
      cause,
    });
  }
  const message = cause instanceof Error ? cause.message : "gitlab request failed";
  return new GitlabClientError(
    message.includes("fail_widget") ? message : `${message} — fail_widget`,
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > GITLAB_MAX_BYTES) {
      await response.body?.cancel();
      throw new GitlabClientError("gitlab body exceeds 1 MiB — fail_widget");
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
      if (total > GITLAB_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new GitlabClientError("gitlab body exceeds 1 MiB — fail_widget");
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

export type { GitlabDump };
