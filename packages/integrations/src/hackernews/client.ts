/**
 * Hacker News Firebase REST. Auth none.
 * GET /v0/user/{id}.json, then /v0/item/{id}.json until 5 stories.
 * JSON.parse + zod. 10s per request, 15s per dump, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty user are fail_widget. Missing token is not fail_job.
 */
import { BodyLimitError, readBoundedBytes } from "../transport.js";
import {
  assertHackernewsActionToken,
  hackernewsAuthorizationHeader,
  hackernewsRequiresAuthorization,
} from "./auth.js";
import type { HackernewsInputs } from "./inputs.js";
import {
  type HackernewsDump,
  type HackernewsStory,
  parseHackernewsStory,
  parseHackernewsUser,
} from "./payload.js";
import { HACKERNEWS_SCOPES } from "./scopes.js";

export const HACKERNEWS_ORIGIN = "https://hacker-news.firebaseio.com";
export const HACKERNEWS_TIMEOUT_MS = 10_000;
export const HACKERNEWS_DUMP_TIMEOUT_MS = 15_000;
export const HACKERNEWS_MAX_BYTES = 1_048_576;
export const HACKERNEWS_STORY_LIMIT = 5;
export const HACKERNEWS_STORY_SCAN = 20;

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const USER_PATH = /^\/v0\/user\/([^/]+)\.json$/;
const ITEM_PATH = /^\/v0\/item\/(\d+)\.json$/;

export class HackernewsClientError extends Error {
  override readonly name = "HackernewsClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type HackernewsFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type HackernewsRunContext = {
  token?: string;
  fetch?: HackernewsFetch;
  inputs?: HackernewsInputs;
  signal?: AbortSignal;
};

export type RestCacheParts = {
  method: string;
  url: string;
  params: Readonly<Record<string, string>>;
};

const clients = new WeakMap<object, HackernewsClient>();

async function waitForResponse<T>(
  work: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
  try {
    return await Promise.race([aborted, work]);
  } finally {
    if (onAbort !== undefined) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

export function restCacheKey(parts: RestCacheParts): string {
  return JSON.stringify({
    method: parts.method,
    url: parts.url,
    params: parts.params,
  });
}

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new HackernewsClientError(
      "hackernews: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedHackernewsUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new HackernewsClientError(
      "hackernews invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new HackernewsClientError("hackernews https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new HackernewsClientError("hackernews url userinfo — fail_widget");
  }
  if (parsed.hostname !== "hacker-news.firebaseio.com") {
    throw new HackernewsClientError("hackernews pinned host — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new HackernewsClientError("hackernews pinned path — fail_widget");
  }
  if (USER_PATH.test(parsed.pathname) || ITEM_PATH.test(parsed.pathname)) {
    assertNotRestLanguages(parsed.href);
    return parsed;
  }
  throw new HackernewsClientError("hackernews pinned path — fail_widget");
}

export function hackernewsUserUrl(id: string): string {
  const url = `${HACKERNEWS_ORIGIN}/v0/user/${encodeURIComponent(id)}.json`;
  assertPinnedHackernewsUrl(url);
  return url;
}

export function hackernewsItemUrl(id: number): string {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new HackernewsClientError("hackernews invalid item id — fail_widget");
  }
  const url = `${HACKERNEWS_ORIGIN}/v0/item/${id}.json`;
  assertPinnedHackernewsUrl(url);
  return url;
}

export function getSharedHackernewsClient(
  run: object,
  context: HackernewsRunContext = {},
): HackernewsClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new HackernewsClient(context);
  clients.set(run, created);
  return created;
}

export function createHackernewsClient(
  context: HackernewsRunContext = {},
): HackernewsClient {
  return new HackernewsClient(context);
}

export class HackernewsClient {
  readonly scopes = HACKERNEWS_SCOPES;
  private readonly fetchImpl: HackernewsFetch;
  private readonly signal: AbortSignal | undefined;
  private readonly restCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<HackernewsDump>>();

  constructor(context: HackernewsRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    this.signal = context.signal;
    if (hackernewsRequiresAuthorization()) {
      assertHackernewsActionToken(context.token);
    }
  }

  fetchDump(user: string): Promise<HackernewsDump> {
    if (this.signal?.aborted) {
      return Promise.reject(this.signal.reason);
    }
    const id = user.trim();
    if (id.length < 1) {
      return Promise.reject(
        new HackernewsClientError("hackernews empty user — fail_widget"),
      );
    }
    const hit = this.dumpCache.get(id);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(id).catch((error: unknown) => {
      this.dumpCache.delete(id);
      throw error;
    });
    this.dumpCache.set(id, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<HackernewsDump> {
    const deadline = AbortSignal.timeout(HACKERNEWS_DUMP_TIMEOUT_MS);
    const budget =
      this.signal === undefined
        ? deadline
        : AbortSignal.any([this.signal, deadline]);
    try {
      const raw = await this.requestJson(hackernewsUserUrl(id), budget);
      const user = parseHackernewsUser(raw);
      if (user == null) {
        throw new HackernewsClientError("hackernews empty user — fail_widget");
      }
      const stories = await this.loadStories(user.submitted, budget, deadline);
      this.signal?.throwIfAborted();
      if (user.karma === undefined) {
        return { user: { id: user.id }, stories };
      }
      return { user: { id: user.id, karma: user.karma }, stories };
    } catch (error) {
      this.signal?.throwIfAborted();
      if (deadline.aborted && error === deadline.reason) {
        throw new HackernewsClientError(
          "hackernews dump timed out — fail_widget",
          undefined,
          { cause: error },
        );
      }
      throw error;
    }
  }

  private async loadStories(
    submitted: readonly number[],
    budget: AbortSignal,
    deadline: AbortSignal,
  ): Promise<HackernewsStory[]> {
    const stories: HackernewsStory[] = [];
    const seen = new Set<number>();
    for (const itemId of submitted.slice(0, HACKERNEWS_STORY_SCAN)) {
      if (stories.length >= HACKERNEWS_STORY_LIMIT) {
        break;
      }
      if (!Number.isSafeInteger(itemId) || itemId < 1 || seen.has(itemId)) {
        continue;
      }
      seen.add(itemId);
      let raw: unknown;
      try {
        raw = await this.requestJson(hackernewsItemUrl(itemId), budget);
      } catch (error) {
        if (
          stories.length > 0 &&
          deadline.aborted &&
          error === deadline.reason
        ) {
          break;
        }
        throw error;
      }
      const story = parseHackernewsStory(raw);
      if (story != null) {
        stories.push(story);
      }
    }
    return stories;
  }

  private requestJson(url: string, budget: AbortSignal): Promise<unknown> {
    budget.throwIfAborted();
    const parsed = assertPinnedHackernewsUrl(url);
    const key = restCacheKey({
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
    });
    const hit = this.restCache.get(key);
    if (hit !== undefined) {
      return waitForResponse(hit, budget);
    }
    const pending = this.readJson(parsed.href, budget).catch(
      (error: unknown) => {
        this.restCache.delete(key);
        throw error;
      },
    );
    this.restCache.set(key, pending);
    return pending;
  }

  private async readJson(url: string, budget: AbortSignal): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...hackernewsAuthorizationHeader(undefined),
    };
    if ("Authorization" in headers) {
      throw new HackernewsClientError(
        "hackernews must not send Authorization — fail_widget",
      );
    }
    const signal = AbortSignal.any([
      budget,
      AbortSignal.timeout(HACKERNEWS_TIMEOUT_MS),
    ]);
    let response: Response;
    try {
      response = await waitForResponse(
        this.fetchImpl(url, {
          method: "GET",
          headers,
          redirect: "error",
          signal,
        }),
        signal,
      );
    } catch (cause: unknown) {
      budget.throwIfAborted();
      throw new HackernewsClientError(
        "hackernews request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      throw new HackernewsClientError(
        `hackernews HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    let body: string;
    try {
      body = new TextDecoder().decode(
        await readBoundedBytes(response, HACKERNEWS_MAX_BYTES, signal),
      );
    } catch (cause) {
      budget.throwIfAborted();
      throw new HackernewsClientError(
        cause instanceof BodyLimitError
          ? "hackernews body exceeds 1 MiB — fail_widget"
          : "hackernews response did not complete — fail_widget",
      );
    }
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new HackernewsClientError(
        "hackernews invalid json — fail_widget",
        200,
        { cause },
      );
    }
  }
}
