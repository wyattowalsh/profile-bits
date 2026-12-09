/**
 * YouTube Data API. Auth required query-key. `key` is applied at send time.
 * Never an Authorization header. Missing token is fail_job before fetch.
 * GET https://www.googleapis.com/youtube/v3/channels
 * GET https://www.googleapis.com/youtube/v3/search
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget.
 */

import {
  YOUTUBE_CHANNELS_PATH,
  YOUTUBE_HOST,
  YOUTUBE_MAX_BYTES,
  YOUTUBE_ORIGIN,
  YOUTUBE_REDIRECT,
  YOUTUBE_SEARCH_PATH,
  YOUTUBE_TIMEOUT_MS,
  YOUTUBE_USER_AGENT,
} from "../../../core/src/catalog/youtube.ts";
import { applyQueryKey, queryKeyRestCacheKey } from "../query-key/index.js";
import { BodyLimitError, readBoundedBytes } from "../transport.js";
import {
  assertYoutubeActionToken,
  youtubeAuthorizationHeader,
} from "./auth.js";
import {
  parseYoutubeChannel,
  parseYoutubeUploads,
  type YoutubeDump,
} from "./payload.js";

export { YOUTUBE_MAX_BYTES, YOUTUBE_TIMEOUT_MS };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const CHANNEL = /^@?[A-Za-z0-9_-]{3,64}$/;

export class YoutubeClientError extends Error {
  override readonly name = "YoutubeClientError";
  readonly outcome: "fail_job" | "fail_widget";
  readonly status?: number;

  constructor(
    outcome: "fail_job" | "fail_widget",
    message: string,
    status?: number,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.outcome = outcome;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type YoutubeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type YoutubeRunContext = {
  token?: string | null;
  fetch?: YoutubeFetch;
};

const clients = new WeakMap<object, YoutubeClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new YoutubeClientError(
      "fail_widget",
      "youtube: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeYoutubeChannel(channel: string): string | undefined {
  const trimmed = channel.trim();
  if (!CHANNEL.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function youtubeChannelsUrl(channel: string): string {
  const url = new URL(YOUTUBE_CHANNELS_PATH, YOUTUBE_ORIGIN);
  url.searchParams.set("part", "snippet,statistics");
  if (/^UC[A-Za-z0-9_-]{10,}$/.test(channel)) {
    url.searchParams.set("id", channel);
  } else {
    url.searchParams.set(
      "forHandle",
      channel.startsWith("@") ? channel.slice(1) : channel,
    );
  }
  assertPinnedYoutubeUrl(url.href);
  return url.href;
}

export function youtubeSearchUrl(channelId: string): string {
  const url = new URL(YOUTUBE_SEARCH_PATH, YOUTUBE_ORIGIN);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("channelId", channelId);
  url.searchParams.set("type", "video");
  url.searchParams.set("order", "date");
  url.searchParams.set("maxResults", "10");
  assertPinnedYoutubeUrl(url.href);
  return url.href;
}

export function assertPinnedYoutubeUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new YoutubeClientError(
      "fail_widget",
      "youtube invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== YOUTUBE_HOST) {
    throw new YoutubeClientError(
      "fail_widget",
      "youtube pinned host — fail_widget",
    );
  }
  if (
    parsed.pathname !== YOUTUBE_CHANNELS_PATH &&
    parsed.pathname !== YOUTUBE_SEARCH_PATH
  ) {
    throw new YoutubeClientError(
      "fail_widget",
      "youtube pinned path — fail_widget",
    );
  }
  if (parsed.searchParams.has("key")) {
    throw new YoutubeClientError(
      "fail_widget",
      "youtube bare url must omit key — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function classifyYoutubeHttp(status: number): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function createYoutubeClient(
  context: YoutubeRunContext = {},
): YoutubeClient {
  return new YoutubeClient(context);
}

export function getSharedYoutubeClient(
  run: object,
  context: YoutubeRunContext = {},
): YoutubeClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new YoutubeClient(context);
  clients.set(run, created);
  return created;
}

export class YoutubeClient {
  private readonly fetchImpl: YoutubeFetch;
  private readonly token: string;
  private readonly bodyCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<YoutubeDump>>();

  constructor(context: YoutubeRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    try {
      assertYoutubeActionToken(context.token);
    } catch (cause: unknown) {
      throw new YoutubeClientError(
        "fail_job",
        cause instanceof Error
          ? cause.message
          : "youtube missing token — fail_job",
        undefined,
        { cause },
      );
    }
    this.token = context.token?.trim() ?? "";
  }

  fetchDump(channel: string): Promise<YoutubeDump> {
    const name = normalizeYoutubeChannel(channel);
    if (name === undefined) {
      const empty = channel.trim().length < 1;
      return Promise.reject(
        new YoutubeClientError(
          "fail_widget",
          empty
            ? "youtube empty channel — fail_widget"
            : "youtube invalid channel — fail_widget",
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

  private async loadDump(channel: string): Promise<YoutubeDump> {
    const raw = await this.requestJson(youtubeChannelsUrl(channel));
    const parsed = parseYoutubeChannel(raw);
    if (parsed == null) {
      throw new YoutubeClientError(
        "fail_widget",
        "youtube empty channel — fail_widget",
      );
    }
    const channelId = readChannelId(raw);
    const search =
      channelId === undefined
        ? { items: [] }
        : await this.requestJson(youtubeSearchUrl(channelId));
    const uploadValues = parseYoutubeUploads(search, parsed.videoCount);
    if (uploadValues == null) {
      throw new YoutubeClientError(
        "fail_widget",
        "youtube uploads failed — fail_widget",
      );
    }
    return { channel: parsed, uploadValues };
  }

  private requestJson(bareUrl: string): Promise<unknown> {
    assertPinnedYoutubeUrl(bareUrl);
    const sent = applyQueryKey(bareUrl, this.token);
    const key = queryKeyRestCacheKey({ method: "GET", url: sent });
    if (key.includes(this.token)) {
      throw new YoutubeClientError(
        "fail_widget",
        "youtube cache key must omit key — fail_widget",
      );
    }
    const hit = this.bodyCache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.readJson(sent).catch((error: unknown) => {
      this.bodyCache.delete(key);
      throw error;
    });
    this.bodyCache.set(key, pending);
    return pending;
  }

  private async readJson(url: string): Promise<unknown> {
    const header = youtubeAuthorizationHeader(this.token);
    if ("Authorization" in header) {
      throw new YoutubeClientError(
        "fail_widget",
        "youtube must not send Authorization — fail_widget",
      );
    }
    const signal = AbortSignal.timeout(YOUTUBE_TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": YOUTUBE_USER_AGENT,
          ...header,
        },
        redirect: YOUTUBE_REDIRECT,
        cache: "no-store",
        signal,
      });
    } catch (cause: unknown) {
      throw new YoutubeClientError(
        "fail_widget",
        redact(
          cause instanceof Error ? cause.message : "youtube request failed",
          this.token,
        ),
        undefined,
        { cause: cause instanceof YoutubeClientError ? undefined : cause },
      );
    }
    if (classifyYoutubeHttp(response.status) !== "render") {
      void response.body?.cancel().catch(() => undefined);
      throw new YoutubeClientError(
        "fail_widget",
        `youtube HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    let text: string;
    try {
      text = new TextDecoder().decode(
        await readBoundedBytes(response, YOUTUBE_MAX_BYTES, signal),
      );
    } catch (cause) {
      throw new YoutubeClientError(
        "fail_widget",
        cause instanceof BodyLimitError
          ? "youtube body exceeds 1 MiB — fail_widget"
          : "youtube response did not complete — fail_widget",
      );
    }
    try {
      return JSON.parse(text) as unknown;
    } catch (cause: unknown) {
      throw new YoutubeClientError(
        "fail_widget",
        "youtube invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function readChannelId(raw: unknown): string | undefined {
  if (raw == null || typeof raw !== "object" || !("items" in raw)) {
    return undefined;
  }
  const items = (raw as { items?: unknown }).items;
  const first = Array.isArray(items) ? items[0] : undefined;
  if (first == null || typeof first !== "object" || !("id" in first)) {
    return undefined;
  }
  const id = (first as { id?: unknown }).id;
  return typeof id === "string" && id.trim() !== "" ? id.trim() : undefined;
}

function redact(message: string, token: string): string {
  return token === "" ? message : message.split(token).join("[redacted]");
}
