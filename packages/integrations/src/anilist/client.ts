/**
 * AniList public GraphQL. Auth none.
 * POST https://graphql.anilist.co with { query, variables }.
 * Cache key is JSON.stringify({ query, variables }).
 * 10s abort, 1 MiB cap, redirect: "error".
 * HTTP 403 is fail_widget. Empty identity is fail_widget. No Authorization.
 */

import {
  ANILIST_GRAPHQL_URL,
  ANILIST_MAX_BYTES,
  ANILIST_ORIGIN,
  ANILIST_REDIRECT,
  ANILIST_TIMEOUT_MS,
  ANILIST_USER_AGENT,
} from "../../../core/src/catalog/anilist.ts";
import {
  anilistAuthorizationHeader,
  anilistRequiresAuthorization,
  assertAnilistActionToken,
} from "./auth.js";
import {
  type AnilistDump,
  parseAnilistActivity,
  parseAnilistUser,
} from "./payload.js";

export { ANILIST_MAX_BYTES, ANILIST_TIMEOUT_MS, ANILIST_USER_AGENT };

export const ANILIST_USER_QUERY = `query AnilistUser($name: String!) {
  User(name: $name) {
    id
    name
    statistics {
      anime { count statuses { status count } }
      manga { count statuses { status count } }
    }
  }
}`;

export const ANILIST_ACTIVITY_QUERY = `query AnilistActivity($userId: Int!) {
  Page(page: 1, perPage: 25) {
    activities(userId: $userId, sort: ID_DESC, type: MEDIA_LIST) {
      ... on ListActivity {
        createdAt
        status
        progress
        media { title { romaji } }
      }
    }
  }
}`;

const USER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;

export class AnilistClientError extends Error {
  override readonly name = "AnilistClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type AnilistFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type AnilistRunContext = {
  token?: string;
  fetch?: AnilistFetch;
};

const clients = new WeakMap<object, AnilistClient>();

export function normalizeAnilistUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!USER_PATTERN.test(trimmed) || trimmed.includes("://")) {
    return undefined;
  }
  return trimmed;
}

export function anilistCacheKey(
  query: string,
  variables: Readonly<Record<string, string | number>>,
): string {
  return JSON.stringify({ query, variables });
}

export function assertAnilistUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new AnilistClientError(
      "anilist invalid url — fail_widget",
      undefined,
      {
        cause,
      },
    );
  }
  if (parsed.origin !== ANILIST_ORIGIN || parsed.pathname !== "/") {
    throw new AnilistClientError("anilist pinned host — fail_widget");
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    throw new AnilistClientError("anilist pinned url — fail_widget");
  }
  return parsed;
}

export function classifyAnilistHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedAnilistClient(
  run: object,
  context: AnilistRunContext = {},
): AnilistClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new AnilistClient(context);
  clients.set(run, created);
  return created;
}

export function createAnilistClient(
  context: AnilistRunContext = {},
): AnilistClient {
  return new AnilistClient(context);
}

export class AnilistClient {
  private readonly fetchImpl: AnilistFetch;
  private readonly graphqlCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<AnilistDump>>();

  constructor(context: AnilistRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertAnilistActionToken(context.token);
    if (anilistRequiresAuthorization()) {
      throw new AnilistClientError("anilist auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<AnilistDump> {
    const name = normalizeAnilistUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new AnilistClientError(
          empty
            ? "anilist empty user — fail_widget"
            : "anilist invalid user — fail_widget",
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

  private async loadDump(name: string): Promise<AnilistDump> {
    const userData = await this.post(ANILIST_USER_QUERY, { name });
    const user = parseAnilistUser(userData);
    if (user == null) {
      throw new AnilistClientError("anilist empty user — fail_widget");
    }
    const activityData = await this.post(ANILIST_ACTIVITY_QUERY, {
      userId: user.id,
    });
    const activity = parseAnilistActivity(activityData);
    if (activity == null) {
      throw new AnilistClientError("anilist activity failed — fail_widget");
    }
    const dump: AnilistDump = { name: user.name, activity };
    if (user.parts !== undefined) {
      dump.parts = user.parts;
    }
    return dump;
  }

  private post(
    query: string,
    variables: Readonly<Record<string, string | number>>,
  ): Promise<unknown> {
    const key = anilistCacheKey(query, variables);
    const parsed: unknown = JSON.parse(key);
    if (
      parsed == null ||
      typeof parsed !== "object" ||
      !("query" in parsed) ||
      typeof parsed.query !== "string"
    ) {
      return Promise.reject(
        new AnilistClientError("anilist cache key — fail_widget"),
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
    variables: Readonly<Record<string, string | number>>,
  ): Promise<unknown> {
    assertAnilistUrl(ANILIST_GRAPHQL_URL);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": ANILIST_USER_AGENT,
      ...anilistAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new AnilistClientError(
        "anilist must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(ANILIST_GRAPHQL_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        redirect: ANILIST_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(ANILIST_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (
        cause instanceof Error &&
        cause.message.toLowerCase().includes("redirect")
      ) {
        throw new AnilistClientError(
          "anilist redirect — fail_widget",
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
        throw new AnilistClientError(
          "anilist timeout — fail_widget",
          undefined,
          {
            cause,
          },
        );
      }
      throw new AnilistClientError(
        "anilist request failed — fail_widget",
        undefined,
        {
          cause,
        },
      );
    }
    if (classifyAnilistHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new AnilistClientError(
        `anilist HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    let parsed: unknown;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new AnilistClientError(
        "anilist invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > ANILIST_MAX_BYTES) {
      await response.body?.cancel();
      throw new AnilistClientError("anilist body exceeds 1 MiB — fail_widget");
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
      if (total > ANILIST_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new AnilistClientError(
          "anilist body exceeds 1 MiB — fail_widget",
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

export type { AnilistDump };
