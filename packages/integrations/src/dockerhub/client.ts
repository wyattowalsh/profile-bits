/**
 * Docker Hub public API. Auth none.
 * GET https://hub.docker.com/v2/repositories/{namespace}/{name}
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  DOCKERHUB_MAX_BYTES,
  DOCKERHUB_ORIGIN,
  DOCKERHUB_REDIRECT,
  DOCKERHUB_REPOSITORIES_PATH,
  DOCKERHUB_TIMEOUT_MS,
  DOCKERHUB_USER_AGENT,
} from "../../../core/src/catalog/dockerhub.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertDockerhubActionToken,
  dockerhubAuthorizationHeader,
  dockerhubRequiresAuthorization,
} from "./auth.js";
import { type DockerhubDump, parseDockerhubRepo } from "./payload.js";

export { DOCKERHUB_MAX_BYTES, DOCKERHUB_TIMEOUT_MS, DOCKERHUB_USER_AGENT };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(DOCKERHUB_ORIGIN).hostname;
const REPOSITORY =
  /^([a-z0-9]+(?:[._-][a-z0-9]+)*)\/([a-z0-9]+(?:[._-][a-z0-9]+)*)$/;

export class DockerhubClientError extends Error {
  override readonly name = "DockerhubClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type DockerhubFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type DockerhubRunContext = {
  token?: string;
  fetch?: DockerhubFetch;
};

const clients = new WeakMap<object, DockerhubClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new DockerhubClientError(
      "dockerhub: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeDockerRepository(
  repository: string,
): { namespace: string; name: string } | undefined {
  const match = REPOSITORY.exec(repository.trim().toLowerCase());
  if (match == null) {
    return undefined;
  }
  const namespace = match[1];
  const name = match[2];
  if (namespace === undefined || name === undefined) {
    return undefined;
  }
  return { namespace, name };
}

export function assertPinnedDockerhubUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new DockerhubClientError(
      "dockerhub invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new DockerhubClientError("dockerhub https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new DockerhubClientError("dockerhub url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new DockerhubClientError("dockerhub pinned host — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new DockerhubClientError("dockerhub pinned url — fail_widget");
  }
  const prefix = `${DOCKERHUB_REPOSITORIES_PATH}/`;
  if (!parsed.pathname.startsWith(prefix)) {
    throw new DockerhubClientError("dockerhub pinned path — fail_widget");
  }
  const rest = parsed.pathname.slice(prefix.length);
  if (normalizeDockerRepository(rest) === undefined) {
    throw new DockerhubClientError("dockerhub pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function dockerhubRepositoryUrl(
  namespace: string,
  name: string,
): string {
  const url = new URL(
    `${DOCKERHUB_REPOSITORIES_PATH}/${encodeURIComponent(namespace)}/${encodeURIComponent(name)}`,
    DOCKERHUB_ORIGIN,
  );
  assertPinnedDockerhubUrl(url.href);
  return url.href;
}

export function classifyDockerhubHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedDockerhubClient(
  run: object,
  context: DockerhubRunContext = {},
): DockerhubClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new DockerhubClient(context);
  clients.set(run, created);
  return created;
}

export function createDockerhubClient(
  context: DockerhubRunContext = {},
): DockerhubClient {
  return new DockerhubClient(context);
}

export class DockerhubClient {
  private readonly fetchImpl: DockerhubFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<DockerhubDump>>();

  constructor(context: DockerhubRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertDockerhubActionToken(context.token);
    if (dockerhubRequiresAuthorization()) {
      throw new DockerhubClientError("dockerhub auth none — fail_widget");
    }
  }

  fetchDump(repository: string): Promise<DockerhubDump> {
    const parts = normalizeDockerRepository(repository);
    if (parts === undefined) {
      const empty = repository.trim().length < 1;
      return Promise.reject(
        new DockerhubClientError(
          empty
            ? "dockerhub empty repository — fail_widget"
            : "dockerhub invalid repository — fail_widget",
        ),
      );
    }
    const key = `${parts.namespace}/${parts.name}`;
    const hit = this.dumpCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(parts.namespace, parts.name).catch(
      (error: unknown) => {
        this.dumpCache.delete(key);
        throw error;
      },
    );
    this.dumpCache.set(key, pending);
    return pending;
  }

  private async loadDump(
    namespace: string,
    name: string,
  ): Promise<DockerhubDump> {
    const body = await this.requestJson(
      dockerhubRepositoryUrl(namespace, name),
    );
    const dump = parseDockerhubRepo(body);
    if (dump == null) {
      throw new DockerhubClientError(
        "dockerhub empty repository — fail_widget",
      );
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedDockerhubUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: {
        Accept: "application/json",
        "User-Agent": DOCKERHUB_USER_AGENT,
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
        redirect: DOCKERHUB_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(DOCKERHUB_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw wrapTransport(cause);
    }
    if (classifyDockerhubHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new DockerhubClientError(
        `dockerhub HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new DockerhubClientError(
        "dockerhub invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function requestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": DOCKERHUB_USER_AGENT,
    ...dockerhubAuthorizationHeader(),
  };
  if ("Authorization" in headers) {
    throw new DockerhubClientError(
      "dockerhub must not send Authorization — fail_widget",
    );
  }
  return headers;
}

function wrapTransport(cause: unknown): DockerhubClientError {
  if (cause instanceof DockerhubClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new DockerhubClientError(
      "dockerhub redirect — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (isTimeoutError(cause)) {
    return new DockerhubClientError(
      "dockerhub timeout — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  return new DockerhubClientError(
    "dockerhub request failed — fail_widget",
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > DOCKERHUB_MAX_BYTES) {
      await response.body?.cancel();
      throw new DockerhubClientError(
        "dockerhub body exceeds 1 MiB — fail_widget",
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
      if (total > DOCKERHUB_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new DockerhubClientError(
          "dockerhub body exceeds 1 MiB — fail_widget",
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

export type { DockerhubDump };
