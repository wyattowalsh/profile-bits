/**
 * Stack Exchange API. Auth required query-key. `key` is applied at send time.
 * site=stackoverflow is pinned. There is no yaml site key. Never an Authorization header.
 * Missing token is fail_job before fetch.
 * GET https://api.stackexchange.com/2.3/users/{id}
 * 10s abort, 1 MiB cap, redirect: "error".
 * 401/403/404/429 and an empty identity are fail_widget.
 */
import {
  STACKEXCHANGE_HOST,
  STACKEXCHANGE_MAX_BYTES,
  STACKEXCHANGE_ORIGIN,
  STACKEXCHANGE_REDIRECT,
  STACKEXCHANGE_SITE,
  STACKEXCHANGE_TIMEOUT_MS,
  STACKEXCHANGE_USER_AGENT,
  STACKEXCHANGE_USERS_PATH,
} from "../../../core/src/catalog/stackexchange.ts";
import { applyQueryKey, queryKeyRestCacheKey } from "../query-key/index.js";
import {
  assertStackexchangeActionToken,
  stackexchangeAuthorizationHeader,
} from "./auth.js";
import {
  parseStackAnswers,
  parseStackUser,
  type StackexchangeDump,
} from "./payload.js";

export { STACKEXCHANGE_MAX_BYTES, STACKEXCHANGE_TIMEOUT_MS };

const REST_LANGUAGES = /\/repos\/[^/]+\/[^/]+\/languages(?:\?|$)/i;
const USER_ID = /^\d{1,12}$/;

export class StackexchangeClientError extends Error {
  override readonly name = "StackexchangeClientError";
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

export type StackexchangeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type StackexchangeRunContext = {
  token?: string | null;
  fetch?: StackexchangeFetch;
};

const clients = new WeakMap<object, StackexchangeClient>();

export function assertNotRestLanguages(url: string): void {
  if (REST_LANGUAGES.test(url)) {
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange: REST /languages is forbidden — fail_widget",
    );
  }
}

export function normalizeStackexchangeId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!USER_ID.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function stackUserUrl(id: string): string {
  const url = new URL(`${STACKEXCHANGE_USERS_PATH}/${id}`, STACKEXCHANGE_ORIGIN);
  url.searchParams.set("site", STACKEXCHANGE_SITE);
  assertPinnedStackUrl(url.href);
  return url.href;
}

export function stackAnswersUrl(id: string): string {
  const url = new URL(
    `${STACKEXCHANGE_USERS_PATH}/${id}/answers`,
    STACKEXCHANGE_ORIGIN,
  );
  url.searchParams.set("site", STACKEXCHANGE_SITE);
  url.searchParams.set("order", "desc");
  url.searchParams.set("sort", "activity");
  url.searchParams.set("pagesize", "10");
  assertPinnedStackUrl(url.href);
  return url.href;
}

export function assertPinnedStackUrl(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch (cause: unknown) {
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange invalid url — fail_widget",
      undefined,
      { cause },
    );
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== STACKEXCHANGE_HOST) {
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange pinned host — fail_widget",
    );
  }
  if (
    parsed.searchParams.get("site") !== STACKEXCHANGE_SITE ||
    parsed.searchParams.has("key")
  ) {
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange pinned site — fail_widget",
    );
  }
  if (!/^\/2\.3\/users\/\d{1,12}(?:\/answers)?$/.test(parsed.pathname)) {
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange pinned path — fail_widget",
    );
  }
  assertNotRestLanguages(parsed.href);
  return parsed;
}

export function classifyStackexchangeHttp(
  status: number,
): "render" | "fail_widget" {
  if (status >= 200 && status < 300) {
    return "render";
  }
  return "fail_widget";
}

export function getSharedStackexchangeClient(
  run: object,
  context: StackexchangeRunContext = {},
): StackexchangeClient {
  const existing = clients.get(run);
  if (existing !== undefined) {
    return existing;
  }
  const created = new StackexchangeClient(context);
  clients.set(run, created);
  return created;
}

export class StackexchangeClient {
  private readonly fetchImpl: StackexchangeFetch;
  private readonly token: string;
  private readonly bodyCache = new Map<string, Promise<unknown>>();
  private readonly dumpCache = new Map<string, Promise<StackexchangeDump>>();

  constructor(context: StackexchangeRunContext = {}) {
    this.fetchImpl = context.fetch ?? globalThis.fetch;
    try {
      assertStackexchangeActionToken(context.token);
    } catch (cause: unknown) {
      throw new StackexchangeClientError(
        "fail_job",
        cause instanceof Error
          ? cause.message
          : "stackexchange missing token — fail_job",
        undefined,
        { cause },
      );
    }
    this.token = context.token?.trim() ?? "";
  }

  fetchDump(id: string): Promise<StackexchangeDump> {
    const userId = normalizeStackexchangeId(id);
    if (userId === undefined) {
      const empty = id.trim().length < 1;
      return Promise.reject(
        new StackexchangeClientError(
          "fail_widget",
          empty
            ? "stackexchange empty id — fail_widget"
            : "stackexchange invalid id — fail_widget",
        ),
      );
    }
    const hit = this.dumpCache.get(userId);
    if (hit !== undefined) {
      return hit;
    }
    const pending = this.loadDump(userId).catch((error: unknown) => {
      this.dumpCache.delete(userId);
      throw error;
    });
    this.dumpCache.set(userId, pending);
    return pending;
  }

  private async loadDump(id: string): Promise<StackexchangeDump> {
    const user = parseStackUser(await this.requestJson(stackUserUrl(id)));
    if (user == null) {
      throw new StackexchangeClientError(
        "fail_widget",
        "stackexchange empty id — fail_widget",
      );
    }
    const answers = parseStackAnswers(await this.requestJson(stackAnswersUrl(id)));
    if (answers == null) {
      throw new StackexchangeClientError(
        "fail_widget",
        "stackexchange answers failed — fail_widget",
      );
    }
    return { user, answers };
  }

  private requestJson(bareUrl: string): Promise<unknown> {
    assertPinnedStackUrl(bareUrl);
    const sent = applyQueryKey(bareUrl, this.token);
    const key = queryKeyRestCacheKey({ method: "GET", url: sent });
    if (key.includes(this.token)) {
      throw new StackexchangeClientError(
        "fail_widget",
        "stackexchange cache key must omit key — fail_widget",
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
    const header = stackexchangeAuthorizationHeader(this.token);
    if ("Authorization" in header) {
      throw new StackexchangeClientError(
        "fail_widget",
        "stackexchange must not send Authorization — fail_widget",
      );
    }
    assertNotRestLanguages(url);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": STACKEXCHANGE_USER_AGENT,
          ...header,
        },
        redirect: STACKEXCHANGE_REDIRECT,
        cache: "no-store",
        signal: AbortSignal.timeout(STACKEXCHANGE_TIMEOUT_MS),
      });
    } catch (cause: unknown) {
      if (cause instanceof StackexchangeClientError) {
        throw cause;
      }
      throw new StackexchangeClientError(
        "fail_widget",
        redact(cause instanceof Error ? cause.message : "stackexchange request failed", this.token),
        undefined,
        { cause },
      );
    }
    if (classifyStackexchangeHttp(response.status) !== "render") {
      await response.body?.cancel();
      throw new StackexchangeClientError(
        "fail_widget",
        `stackexchange HTTP ${response.status} — fail_widget`,
        response.status,
      );
    }
    const body = await readCapped(response, this.token);
    try {
      return JSON.parse(body) as unknown;
    } catch (cause: unknown) {
      throw new StackexchangeClientError(
        "fail_widget",
        "stackexchange invalid json — fail_widget",
        response.status,
        { cause },
      );
    }
  }
}

function redact(message: string, token: string): string {
  return token === "" ? message : message.split(token).join("[redacted]");
}

async function readCapped(response: Response, token: string): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared != null && Number(declared) > STACKEXCHANGE_MAX_BYTES) {
    await response.body?.cancel();
    throw new StackexchangeClientError(
      "fail_widget",
      "stackexchange body exceeds 1 MiB — fail_widget",
    );
  }
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > STACKEXCHANGE_MAX_BYTES) {
    throw new StackexchangeClientError(
      "fail_widget",
      redact("stackexchange body exceeds 1 MiB — fail_widget", token),
    );
  }
  return text;
}
