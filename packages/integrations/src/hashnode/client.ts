/**
 * Hashnode public GraphQL. Auth none.
 * POST https://gql.hashnode.com with { query, variables }.
 * Cache key is JSON.stringify({ query, variables }).
 * 10s abort, 1 MiB cap, redirect: "error".
 * HTTP 403 is fail_widget. Empty identity is fail_widget. No Authorization.
 */

import {
  HASHNODE_GRAPHQL_URL,
  HASHNODE_MAX_BYTES,
  HASHNODE_ORIGIN,
  HASHNODE_REDIRECT,
  HASHNODE_TIMEOUT_MS,
  HASHNODE_USER_AGENT,
} from "../../../core/src/catalog/hashnode.ts";
import {
  assertHashnodeActionToken,
  hashnodeAuthorizationHeader,
  hashnodeRequiresAuthorization,
} from "./auth.js";
import { type HashnodeDump, parseHashnodeData } from "./payload.js";

export { HASHNODE_MAX_BYTES, HASHNODE_TIMEOUT_MS, HASHNODE_USER_AGENT };

export const HASHNODE_QUERY = `query HashnodeUser($username: String!) {
  user(username: $username) {
    username
    followersCount
    posts(page: 1, pageSize: 6) {
      nodes {
        title
        url
        publishedAt
        reactionCount
      }
    }
  }
}`;

const USER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export class HashnodeClientError extends Error {
  override readonly name = "HashnodeClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type HashnodeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type HashnodeRunContext = {
  token?: string;
  fetch?: HashnodeFetch;
};

const clients = new WeakMap<object, HashnodeClient>();

export function normalizeHashnodeUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function hashnodeCacheKey(
  query: string,
  variables: Readonly<Record<string, string>>,
): string {
  return JSON.stringify({ query, variables });
}

export function assertHashnodeUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new HashnodeClientError(
      "hashnode invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.origin !== HASHNODE_ORIGIN || parsed.pathname !== "/") {
    throw new HashnodeClientError("hashnode pinned host — fail_widget");
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new HashnodeClientError("hashnode pinned url — fail_widget");
  }
  return parsed;
}

export function classifyHashnodeHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedHashnodeClient(
  run: object,
  context: HashnodeRunContext = {},
): HashnodeClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new HashnodeClient(context);
  clients.set(run, created);
  return created;
}

export function createHashnodeClient(
  context: HashnodeRunContext = {},
): HashnodeClient {
  return new HashnodeClient(context);
}

export class HashnodeClient {
  private readonly fetchImpl: HashnodeFetch;
  private readonly graphqlCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<HashnodeDump>>();

  constructor(context: HashnodeRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertHashnodeActionToken(context.token);
    if (hashnodeRequiresAuthorization()) {
      throw new HashnodeClientError("hashnode auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<HashnodeDump> {
    const username = normalizeHashnodeUser(user);
    if (username === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new HashnodeClientError(
          empty
            ? "hashnode empty user — fail_widget"
            : "hashnode invalid user — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(username);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(username).catch((error: unknown) => {
      this.dumpCache.delete(username);
      throw error;
    });
    this.dumpCache.set(username, pending);
    return pending;
  }

  private async loadDump(username: string): Promise<HashnodeDump> {
    const variables = { username };
    const data = await this.post(HASHNODE_QUERY, variables);
    const dump = parseHashnodeData(data);
    if (dump == null) {
      throw new HashnodeClientError("hashnode empty user — fail_widget");
    }
    return dump;
  }

  private post(
    query: string,
    variables: Readonly<Record<string, string>>,
  ): Promise<unknown> {
    const key = hashnodeCacheKey(query, variables);
    const parsed: unknown = JSON.parse(key);
    if (
      parsed == null ||
      typeof parsed !== "object" ||
      !("query" in parsed) ||
      typeof parsed.query !== "string"
    ) {
      return Promise.reject(
        new HashnodeClientError("hashnode cache key — fail_widget"),
      );
    }
    const hit = this.graphqlCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.send(query, variables).catch((error: unknown) => {
      this.graphqlCache.delete(key);
      throw error;
    });
    this.graphqlCache.set(key, pending);
    return pending;
  }

  private async send(
    query: string,
    variables: Readonly<Record<string, string>>,
  ): Promise<unknown> {
    assertHashnodeUrl(HASHNODE_GRAPHQL_URL);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": HASHNODE_USER_AGENT,
      ...hashnodeAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new HashnodeClientError(
        "hashnode must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(HASHNODE_GRAPHQL_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        redirect: HASHNODE_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(HASHNODE_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (
        cause instanceof Error &&
        cause.message.toLowerCase().includes("redirect")
      ) {
        throw new HashnodeClientError(
          "hashnode redirect — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      if (
        cause instanceof Error &&
        (cause.name === "TimeoutError" ||
          cause.message.toLowerCase().includes("timeout") ||
          cause.message.toLowerCase().includes("aborted"))
      ) {
        throw new HashnodeClientError(
          "hashnode timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new HashnodeClientError(
        "hashnode request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyHashnodeHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new HashnodeClientError(
        `hashnode HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new HashnodeClientError(
        "hashnode invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
    const root =
      parsed != null && typeof parsed === "object"
        ? (parsed as { data?: unknown })
        : null;
    return root?.data;
  }
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > HASHNODE_MAX_BYTES) {
      await response.body?.cancel();
      throw new HashnodeClientError(
        "hashnode body exceeds 1 MiB — fail_widget",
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
      if (total > HASHNODE_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new HashnodeClientError(
          "hashnode body exceeds 1 MiB — fail_widget",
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

export type { HashnodeDump };
