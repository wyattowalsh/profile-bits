/**
 * MusicBrainz public API. Auth none.
 * GET https://musicbrainz.org/ws/2/artist/{id}?fmt=json&inc=releases
 * User-Agent profile-bits. Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  MUSICBRAINZ_ACCEPT,
  MUSICBRAINZ_FMT,
  MUSICBRAINZ_MAX_BYTES,
  MUSICBRAINZ_ORIGIN,
  MUSICBRAINZ_REDIRECT,
  MUSICBRAINZ_TIMEOUT_MS,
  MUSICBRAINZ_USER_AGENT,
} from "../../../core/src/catalog/musicbrainz.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertMusicbrainzActionToken,
  musicbrainzAuthorizationHeader,
  musicbrainzRequiresAuthorization,
} from "./auth.js";
import { type MusicbrainzDump, parseMusicbrainzArtist } from "./payload.js";
import { MUSICBRAINZ_ID, normalizeMusicbrainzId } from "./user.js";

export {
  MUSICBRAINZ_MAX_BYTES,
  MUSICBRAINZ_TIMEOUT_MS,
  MUSICBRAINZ_USER_AGENT,
};

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(MUSICBRAINZ_ORIGIN).hostname;
const ARTIST_PATH =
  /^\/ws\/2\/artist\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

export class MusicbrainzClientError extends Error {
  override readonly name = "MusicbrainzClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type MusicbrainzFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type MusicbrainzRunContext = {
  token?: string;
  fetch?: MusicbrainzFetch;
};

const clients = new WeakMap<object, MusicbrainzClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new MusicbrainzClientError(
      "musicbrainz: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedMusicbrainzUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new MusicbrainzClientError(
      "musicbrainz invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new MusicbrainzClientError("musicbrainz https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new MusicbrainzClientError("musicbrainz url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new MusicbrainzClientError("musicbrainz pinned host — fail_widget");
  }
  if (parsed.hash !== "") {
    throw new MusicbrainzClientError("musicbrainz pinned url — fail_widget");
  }
  const match = ARTIST_PATH.exec(parsed.pathname);
  const id = match?.[1];
  if (id === undefined || !MUSICBRAINZ_ID.test(id)) {
    throw new MusicbrainzClientError("musicbrainz pinned path — fail_widget");
  }
  const keys = [...parsed.searchParams.keys()].sort();
  if (
    keys.length !== 2 ||
    keys[0] !== "fmt" ||
    keys[1] !== "inc" ||
    parsed.searchParams.get("fmt") !== MUSICBRAINZ_FMT ||
    parsed.searchParams.get("inc") !== "releases"
  ) {
    throw new MusicbrainzClientError("musicbrainz pinned query — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function musicbrainzArtistUrl(id: string): string {
  const url = new URL(`/ws/2/artist/${id}`, MUSICBRAINZ_ORIGIN);
  url.searchParams.set("fmt", MUSICBRAINZ_FMT);
  url.searchParams.set("inc", "releases");
  assertPinnedMusicbrainzUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyMusicbrainzHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedMusicbrainzClient(
  run: object,
  context: MusicbrainzRunContext = {},
): MusicbrainzClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new MusicbrainzClient(context);
  clients.set(run, created);
  return created;
}

export function createMusicbrainzClient(
  context: MusicbrainzRunContext = {},
): MusicbrainzClient {
  return new MusicbrainzClient(context);
}

export class MusicbrainzClient {
  private readonly fetchImpl: MusicbrainzFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<MusicbrainzDump>>();

  constructor(context: MusicbrainzRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertMusicbrainzActionToken(context.token);
    if (musicbrainzRequiresAuthorization()) {
      throw new MusicbrainzClientError("musicbrainz auth none — fail_widget");
    }
  }

  fetchDump(id: string): Promise<MusicbrainzDump> {
    const mbid = normalizeMusicbrainzId(id);
    if (mbid === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new MusicbrainzClientError(
          empty
            ? "musicbrainz empty id — fail_widget"
            : "musicbrainz invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(mbid);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(mbid).catch((error: unknown) => {
      this.dumpCache.delete(mbid);
      throw error;
    });
    this.dumpCache.set(mbid, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<MusicbrainzDump> {
    const dump = parseMusicbrainzArtist(
      await this.requestJson(musicbrainzArtistUrl(id)),
    );
    if (dump == null) {
      throw new MusicbrainzClientError("musicbrainz empty id — fail_widget");
    }
    return dump;
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedMusicbrainzUrl(url);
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
        Accept: MUSICBRAINZ_ACCEPT,
        "User-Agent": MUSICBRAINZ_USER_AGENT,
      },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: MUSICBRAINZ_ACCEPT,
      "User-Agent": MUSICBRAINZ_USER_AGENT,
      ...musicbrainzAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new MusicbrainzClientError(
        "musicbrainz must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: MUSICBRAINZ_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(MUSICBRAINZ_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof MusicbrainzClientError) {
        throw cause;
      }
      if (isRedirectFetchError(cause)) {
        throw new MusicbrainzClientError(
          "musicbrainz redirect — fail_widget",
          undefined,
          { cause },
        );
      }
      if (isTimeoutError(cause)) {
        throw new MusicbrainzClientError(
          "musicbrainz timeout — fail_widget",
          undefined,
          { cause },
        );
      }
      throw new MusicbrainzClientError(
        "musicbrainz request failed — fail_widget",
        undefined,
        { cause },
      );
    }
    if (classifyMusicbrainzHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new MusicbrainzClientError(
        `musicbrainz HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new MusicbrainzClientError(
        "musicbrainz invalid json — fail_widget",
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
    if (Number.isFinite(length) && length > MUSICBRAINZ_MAX_BYTES) {
      await response.body?.cancel();
      throw new MusicbrainzClientError(
        "musicbrainz body exceeds 1 MiB — fail_widget",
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
      if (total > MUSICBRAINZ_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new MusicbrainzClientError(
          "musicbrainz body exceeds 1 MiB — fail_widget",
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

export type { MusicbrainzDump };
