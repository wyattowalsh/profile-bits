/**
 * Launchpad public API. Auth none.
 * GET https://api.launchpad.net/1.0/~{user}
 * GET https://api.launchpad.net/1.0/~{user}/ppas
 * Accept application/json. https only.
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget. No Authorization.
 */

import {
  LAUNCHPAD_ACCEPT,
  LAUNCHPAD_MAX_BYTES,
  LAUNCHPAD_ORIGIN,
  LAUNCHPAD_REDIRECT,
  LAUNCHPAD_TIMEOUT_MS,
} from "../../../core/src/catalog/launchpad.ts";
import { RequestCache, type RestCacheParts } from "../cache.js";
import {
  assertLaunchpadActionToken,
  launchpadAuthorizationHeader,
  launchpadRequiresAuthorization,
} from "./auth.js";
import {
  type LaunchpadDump,
  type LaunchpadPpa,
  parseLaunchpadPerson,
  parseLaunchpadPpas,
} from "./payload.js";
import { normalizeLaunchpadUser } from "./user.js";

export { LAUNCHPAD_MAX_BYTES, LAUNCHPAD_TIMEOUT_MS };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const PINNED_HOST = new URL(LAUNCHPAD_ORIGIN).hostname;

export class LaunchpadClientError extends Error {
  override readonly name = "LaunchpadClientError";
  readonly outcome = "fail_widget" as const;
  readonly status?: number;

  constructor(message: string, status?: number, options?: { cause?: unknown }) {
    super(message, options);
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type LaunchpadFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type LaunchpadRunContext = {
  token?: string;
  fetch?: LaunchpadFetch;
};

const clients = new WeakMap<object, LaunchpadClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new LaunchpadClientError(
      "launchpad: REST /languages is forbidden — fail_widget",
    );
  }
}

export function assertPinnedLaunchpadUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new LaunchpadClientError(
      "launchpad invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:") {
    throw new LaunchpadClientError("launchpad https only — fail_widget");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new LaunchpadClientError("launchpad url userinfo — fail_widget");
  }
  if (parsed.hostname !== PINNED_HOST || parsed.port !== "") {
    throw new LaunchpadClientError("launchpad pinned host — fail_widget");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new LaunchpadClientError("launchpad pinned query — fail_widget");
  }
  const match = /^\/1\.0\/~([^/]+)(\/ppas)?$/.exec(parsed.pathname);
  const segment = match?.[1];
  if (match == null || segment === undefined) {
    throw new LaunchpadClientError("launchpad pinned path — fail_widget");
  }
  let name: string;
  try {
    name = decodeURIComponent(segment);
  } catch (cause: unknown) {
    throw new LaunchpadClientError(
      "launchpad pinned path — fail_widget",
      undefined,
      { cause },
    );
  }
  if (normalizeLaunchpadUser(name) !== name) {
    throw new LaunchpadClientError("launchpad pinned path — fail_widget");
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function launchpadPersonUrl(user: string): string {
  const url = new URL(`/1.0/~${encodeURIComponent(user)}`, LAUNCHPAD_ORIGIN);
  assertPinnedLaunchpadUrl(url.href);
  return url.href;
}

export function launchpadPpasUrl(user: string): string {
  const url = new URL(
    `/1.0/~${encodeURIComponent(user)}/ppas`,
    LAUNCHPAD_ORIGIN,
  );
  assertPinnedLaunchpadUrl(url.href);
  return url.href;
}

/** Non-2xx fails the widget, including 401, 403, 404, and 429. */
export function classifyLaunchpadHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedLaunchpadClient(
  run: object,
  context: LaunchpadRunContext = {},
): LaunchpadClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new LaunchpadClient(context);
  clients.set(run, created);
  return created;
}

export function createLaunchpadClient(
  context: LaunchpadRunContext = {},
): LaunchpadClient {
  return new LaunchpadClient(context);
}

export class LaunchpadClient {
  private readonly fetchImpl: LaunchpadFetch;
  private readonly restCache = new RequestCache();
  private readonly dumpCache = new Map<string, Promise<LaunchpadDump>>();

  constructor(context: LaunchpadRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    assertLaunchpadActionToken(context.token);
    if (launchpadRequiresAuthorization()) {
      throw new LaunchpadClientError("launchpad auth none — fail_widget");
    }
  }

  fetchDump(user: string): Promise<LaunchpadDump> {
    const name = normalizeLaunchpadUser(user);
    if (name === undefined) {
      const empty = user.trim().length < 1;
      return Promise.reject(
        new LaunchpadClientError(
          empty
            ? "launchpad empty user — fail_widget"
            : "launchpad invalid user — fail_widget",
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

  private async loadDump(name: string): Promise<LaunchpadDump> {
    const personBody = await this.requestJson(launchpadPersonUrl(name));
    const person = parseLaunchpadPerson(personBody);
    if (person == null) {
      throw new LaunchpadClientError("launchpad empty user — fail_widget");
    }
    const ppaBody = await this.requestJson(launchpadPpasUrl(name));
    const ppas = parseLaunchpadPpas(ppaBody);
    if (ppas == null) {
      throw new LaunchpadClientError("launchpad ppas failed — fail_widget");
    }
    return { person, ppas };
  }

  private requestJson(url: string): Promise<unknown> {
    const parsed = assertPinnedLaunchpadUrl(url);
    const parts: RestCacheParts = {
      method: "GET",
      url: parsed.origin + parsed.pathname,
      params: {},
      auth: "none",
      headers: { Accept: LAUNCHPAD_ACCEPT },
    };
    return this.restCache.get(parts, () => this.readJson(parsed.href));
  }

  private async readJson(url: string): Promise<unknown> {
    assertNotRestLanguages(url);
    const headers: Record<string, string> = {
      Accept: LAUNCHPAD_ACCEPT,
      ...launchpadAuthorizationHeader(),
    };
    if ("Authorization" in headers) {
      throw new LaunchpadClientError(
        "launchpad must not send Authorization — fail_widget",
      );
    }
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers,
        redirect: LAUNCHPAD_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(LAUNCHPAD_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      throw mapFetchError(cause);
    }
    if (classifyLaunchpadHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new LaunchpadClientError(
        `launchpad HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCappedBody(response);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new LaunchpadClientError(
        "launchpad invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function mapFetchError(cause: unknown): LaunchpadClientError {
  if (cause instanceof LaunchpadClientError) {
    return cause;
  }
  if (isRedirectFetchError(cause)) {
    return new LaunchpadClientError(
      "launchpad redirect — fail_widget",
      undefined,
      { cause },
    );
  }
  if (isTimeoutError(cause)) {
    return new LaunchpadClientError(
      "launchpad timeout — fail_widget",
      undefined,
      { cause },
    );
  }
  return new LaunchpadClientError(
    "launchpad request failed — fail_widget",
    undefined,
    { cause },
  );
}

async function readCappedBody(response: Response): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && declared.trim() !== "") {
    const length = Number(declared);
    if (Number.isFinite(length) && length > LAUNCHPAD_MAX_BYTES) {
      await response.body?.cancel();
      throw new LaunchpadClientError(
        "launchpad body exceeds 1 MiB — fail_widget",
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
      if (total > LAUNCHPAD_MAX_BYTES) {
        cancelled = true;
        await reader.cancel();
        throw new LaunchpadClientError(
          "launchpad body exceeds 1 MiB — fail_widget",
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

export type { LaunchpadDump, LaunchpadPpa };
