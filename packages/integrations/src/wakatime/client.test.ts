import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import type { ClientRequest, IncomingMessage } from "node:http";
import type { RequestOptions } from "node:https";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import type { RunLogEvent } from "@profile-bits/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { WakatimeRequestCache } from "./cache.js";
import {
  createWakatimeClient,
  encodeBasicAuthorization,
  isBlockedAddress,
  WAKATIME_MAX_BYTES,
  WAKATIME_TIMEOUT_MS,
  WakatimeClientError,
} from "./client.js";

const httpsRequestMock = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("https.request is unmocked; pin-path tests must stub it");
  }),
);

vi.mock("node:https", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:https")>();
  return {
    ...actual,
    request: httpsRequestMock,
  };
});

const TOKEN = "waka_test_token";
const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const last7Days = JSON.parse(
  readFileSync(join(fixturesDir, "last_7_days.json"), "utf8"),
) as unknown;

const publicLookup = (async () => [
  { address: "1.1.1.1", family: 4 as const },
]) as typeof import("node:dns/promises").lookup;

const CLOUD_STATS =
  "https://wakatime.com/api/v1/users/current/stats/last_7_days";
const WAKAPI_STATS =
  "https://wakapi.dev/api/compat/wakatime/v1/users/current/stats/last_7_days";

function spyConsole() {
  return {
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
    info: vi.spyOn(console, "info").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
  };
}

function loggedHaystack(spies: ReturnType<typeof spyConsole>): string {
  return JSON.stringify([
    ...spies.log.mock.calls,
    ...spies.info.mock.calls,
    ...spies.warn.mock.calls,
    ...spies.error.mock.calls,
  ]);
}

function jsonResponse(
  status: number,
  body: unknown = {},
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extraHeaders },
  });
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  return input.url;
}

function headerValue(
  headers: RequestOptions["headers"],
  name: string,
): string | undefined {
  if (headers == null || Array.isArray(headers)) {
    return undefined;
  }
  const record = headers as Record<string, unknown>;
  const value = record[name] ?? record[name.toLowerCase()];
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value.join(", ");
  }
  return undefined;
}

function stubPinnedHttpsRequest(body: unknown): {
  url: URL | undefined;
  options: RequestOptions | undefined;
} {
  const captured: {
    url: URL | undefined;
    options: RequestOptions | undefined;
  } = { url: undefined, options: undefined };

  httpsRequestMock.mockImplementation(
    (url: unknown, options: unknown, callback?: unknown): ClientRequest => {
      captured.url = url as URL;
      captured.options = options as RequestOptions;
      const json = JSON.stringify(body);
      const res = new PassThrough();
      Object.assign(res, {
        statusCode: 200,
        headers: { "content-type": "application/json" },
      });
      const req = new EventEmitter() as EventEmitter & {
        end: () => ClientRequest;
        destroy: (error?: Error) => ClientRequest;
      };
      req.end = () => {
        queueMicrotask(() => {
          if (typeof callback === "function") {
            (callback as (incoming: IncomingMessage) => void)(
              res as unknown as IncomingMessage,
            );
          }
          res.end(json);
        });
        return req as unknown as ClientRequest;
      };
      req.destroy = (error?: Error) => {
        if (error != null) {
          req.emit("error", error);
        }
        return req as unknown as ClientRequest;
      };
      return req as unknown as ClientRequest;
    },
  );

  return captured;
}

describe("WakatimeClientError", () => {
  it("keeps ctor arity and derives code from outcome and status", () => {
    const error = new WakatimeClientError("fail_widget", "not found", 404);
    expect(error.outcome).toBe("fail_widget");
    expect(error.message).toBe("not found");
    expect(error.status).toBe(404);
    expect(error.code).toBe("http_not_found");
  });

  it("redacts secrets from the constructor message", () => {
    const error = new WakatimeClientError(
      "fail_widget",
      "Authorization: Basic leaked",
    );
    expect(error.message).not.toMatch(/Basic\s+\S+/i);
    expect(error.message).toContain("[redacted]");
    expect(error.code).toBe("transport");
  });

  it.each([
    ["fail_job", "wakatime_token is required", undefined, "missing_token"],
    [
      "fail_widget",
      "api_domain resolved to no addresses",
      undefined,
      "dns_no_addresses",
    ],
    [
      "fail_widget",
      "api_domain resolved to a blocked address",
      undefined,
      "dns_blocked",
    ],
    ["fail_widget", "body exceeds 1 MiB", undefined, "body_too_large"],
    [
      "fail_widget",
      "WakaTime stats response is invalid",
      200,
      "invalid_response",
    ],
    ["fail_widget", "socket hang up", undefined, "transport"],
    [
      "fail_run",
      "WakaTime stats request failed (401)",
      401,
      "http_unauthorized",
    ],
    [
      "fail_widget",
      "WakaTime stats request failed (404)",
      404,
      "http_not_found",
    ],
    [
      "fail_widget",
      "WakaTime stats request failed (400)",
      400,
      "http_bad_request",
    ],
    [
      "fail_after_backoff",
      "WakaTime stats request failed (403)",
      403,
      "http_forbidden",
    ],
    [
      "fail_after_backoff",
      "WakaTime stats request failed (429)",
      429,
      "http_rate_limited",
    ],
    [
      "fail_after_backoff",
      "WakaTime stats request failed (302)",
      302,
      "http_redirect",
    ],
    [
      "fail_after_backoff",
      "WakaTime stats request failed (202)",
      202,
      "http_accepted",
    ],
    [
      "fail_after_backoff",
      "WakaTime stats request failed (500)",
      500,
      "http_server",
    ],
    ["fail_after_backoff", "WakaTime stats request failed (200)", 200, "stale"],
    [
      "fail_run",
      "WakaTime stats request failed",
      undefined,
      "http_unclassified",
    ],
    [
      "fail_widget",
      "api_domain is not allowed",
      undefined,
      "unsafe_api_domain",
    ],
  ] as const)(
    "defaults %s + %s + %s to %s",
    (outcome, message, status, code) => {
      const error = new WakatimeClientError(outcome, message, status);
      expect(error.code).toBe(code);
    },
  );
});

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "::1",
    "::ffff:127.0.0.1",
    "0:0:0:0:0:0:0:1",
    "::ffff:7f00:1",
    "0:0:0:0:0:ffff:169.254.169.254",
    "fe81::1",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it("allows a public unicast address", () => {
    expect(isBlockedAddress("1.1.1.1")).toBe(false);
  });
});

describe("createWakatimeClient", () => {
  it("bounds DNS before the request even without a caller signal", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(deadline.signal);
    const started = Promise.withResolvers<void>();
    const lookup: typeof publicLookup = () => {
      started.resolve();
      return new Promise(() => {});
    };
    const fetch = vi.fn();
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakapi.dev",
      fetch,
      lookup,
    });
    const pending = client.fetchStats({
      range: "last_7_days",
      include: [],
      limit: 1,
    });
    const failure = expect(pending).rejects.toMatchObject({
      name: "WakatimeClientError",
      message: "api_domain lookup failed",
    });
    await started.promise;
    deadline.abort(new DOMException("lookup deadline", "TimeoutError"));
    await failure;
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reuses authenticated data only for the same credential in a shared cache", async () => {
    const cache = new WakatimeRequestCache();
    const firstFetch = vi.fn(async () => jsonResponse(200, last7Days));
    const secondFetch = vi.fn(async () => jsonResponse(401));
    const create = (token: string, fetch: typeof firstFetch) =>
      createWakatimeClient({
        token,
        apiDomain: "wakapi.dev",
        fetch,
        lookup: publicLookup,
        cache,
      });
    const request = { range: "last_7_days", include: [], limit: 1 } as const;
    const first = await create(TOKEN, firstFetch).fetchStats(request);
    await expect(
      create("waka_second_test_token", secondFetch).fetchStats(request),
    ).rejects.toMatchObject({ status: 401 });
    await expect(create(TOKEN, secondFetch).fetchStats(request)).resolves.toBe(
      first,
    );
    expect(firstFetch).toHaveBeenCalledOnce();
    expect(secondFetch).toHaveBeenCalledOnce();
  });

  it("honors an already-aborted run before lookup or fetch", async () => {
    const fetch = vi.fn();
    const lookup = vi.fn(publicLookup);
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakapi.dev",
      fetch,
      lookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: [],
        limit: 1,
        signal: AbortSignal.abort(),
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(lookup).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("cancels the current response body on the run signal", async () => {
    const abort = new AbortController();
    const cancel = vi.fn();
    const fetch = vi.fn(
      async () => new Response(new ReadableStream({ cancel })),
    );
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakapi.dev",
      fetch,
      lookup: publicLookup,
    });
    const result = client.fetchStats({
      range: "last_7_days",
      include: [],
      limit: 1,
      signal: abort.signal,
    });
    const rejection = expect(result).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    abort.abort();
    await rejection;
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("stops waiting for retries on the run signal", async () => {
    const abort = new AbortController();
    const sleep = vi.fn(() => new Promise<void>(() => {}));
    const fetch = vi.fn(async () => jsonResponse(429));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakapi.dev",
      fetch,
      lookup: publicLookup,
      sleep,
    });
    const result = client.fetchStats({
      range: "last_7_days",
      include: [],
      limit: 1,
      signal: abort.signal,
    });
    const rejection = expect(result).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.waitFor(() => expect(sleep).toHaveBeenCalledOnce());
    abort.abort();
    await rejection;
    expect(sleep).toHaveBeenCalledExactlyOnceWith(200, abort.signal);
    expect(fetch).toHaveBeenCalledOnce();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    httpsRequestMock.mockReset();
    httpsRequestMock.mockImplementation(() => {
      throw new Error("https.request is unmocked; pin-path tests must stub it");
    });
  });

  it("refuses a missing token before fetch", () => {
    expect(() =>
      createWakatimeClient({ token: "", apiDomain: "wakatime.com" }),
    ).toThrow(
      expect.objectContaining({
        name: "WakatimeClientError",
        outcome: "fail_job",
        code: "missing_token",
      }),
    );
  });

  it("GETs the Cloud URL with RFC Basic and fixture last_7_days", async () => {
    const spies = spyConsole();
    const fetchImpl = vi.fn(async () => jsonResponse(200, last7Days));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    const payload = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(payload.languages).toBeDefined();
    expect(payload.editors).toBeDefined();
    expect(payload.projects).toBeDefined();
    expect(payload.operating_systems).toBeDefined();
    expect(payload.languages?.[0]).toMatchObject({
      name: "TypeScript",
      percent: 64.8,
      text: "2 hrs 13 mins",
    });
    expect(payload).not.toHaveProperty("os");
    expect(fetchImpl).toHaveBeenCalledTimes(5);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(requestUrl(url as RequestInfo | URL)).toBe(CLOUD_STATS);
    expect(requestUrl(url as RequestInfo | URL)).not.toContain("api_key");
    expect(init).toMatchObject({
      method: "GET",
      redirect: "error",
      headers: {
        Authorization: encodeBasicAuthorization(TOKEN),
        Accept: "application/json",
      },
    });
    for (const call of fetchImpl.mock.calls) {
      const href = requestUrl(call[0] as RequestInfo | URL);
      expect(href).not.toContain("api_key");
      expect(href).not.toContain("heartbeats");
      expect(href).not.toContain("durations");
      expect(call[1]).toMatchObject({
        method: "GET",
        headers: {
          Authorization: encodeBasicAuthorization(TOKEN),
          Accept: "application/json",
        },
      });
    }
    expect(loggedHaystack(spies)).not.toContain(TOKEN);
    expect(encodeBasicAuthorization(TOKEN)).toBe(
      `Basic ${Buffer.from(`${TOKEN}:`, "utf8").toString("base64")}`,
    );
  });

  it("GETs the Wakapi compat URL", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, last7Days));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakapi.dev",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    const payload = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(payload.languages).toBeDefined();
    expect(payload).not.toHaveProperty("all_time_since_today");
    expect(payload).not.toHaveProperty("summaries");
    expect(payload).not.toHaveProperty("statusbar_today");
    expect(payload).not.toHaveProperty("goals");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url] = fetchImpl.mock.calls[0] ?? [];
    expect(requestUrl(url as RequestInfo | URL)).toBe(WAKAPI_STATS);
  });

  it("never sends a request without Authorization", async () => {
    const fetchImpl = vi.fn();
    expect(() =>
      createWakatimeClient({
        token: "   ",
        apiDomain: "wakatime.com",
        fetch: fetchImpl,
        lookup: publicLookup,
      }),
    ).toThrow(/wakatime_token/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fails closed when DNS resolves to a private IP", async () => {
    const fetchImpl = vi.fn();
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: (async () => [
        { address: "127.0.0.1", family: 4 as const },
      ]) as typeof import("node:dns/promises").lookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      code: "dns_blocked",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each(["::ffff:7f00:1", "0:0:0:0:0:ffff:169.254.169.254", "fe81::1"])(
    "fails closed before fetch when DNS returns bypass address %s",
    async (address) => {
      const fetchImpl = vi.fn();
      const lookup = vi.fn(async () => [
        { address, family: 6 as const },
      ]) as typeof import("node:dns/promises").lookup;
      const client = createWakatimeClient({
        token: TOKEN,
        apiDomain: "wakapi.dev",
        fetch: fetchImpl,
        lookup,
      });
      await expect(
        client.fetchStats({
          range: "last_7_days",
          include: ["languages"],
          limit: 8,
        }),
      ).rejects.toMatchObject({
        outcome: "fail_widget",
        code: "dns_blocked",
        message: "api_domain resolved to a blocked address",
      });
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(lookup).toHaveBeenCalledWith("wakapi.dev", { all: true });
    },
  );

  it("fails closed when DNS returns no addresses", async () => {
    const fetchImpl = vi.fn();
    const lookup = vi.fn(
      async () => [],
    ) as typeof import("node:dns/promises").lookup;
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      code: "dns_no_addresses",
      message: "api_domain resolved to no addresses",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(lookup).toHaveBeenCalledWith("wakatime.com", { all: true });
  });

  it("fails closed before fetch when DNS mixes public A and private AAAA", async () => {
    const fetchImpl = vi.fn();
    const lookup = vi.fn(async () => [
      { address: "1.1.1.1", family: 4 as const },
      { address: "fd00::1", family: 6 as const },
    ]) as typeof import("node:dns/promises").lookup;
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      code: "dns_blocked",
      message: "api_domain resolved to a blocked address",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(httpsRequestMock).not.toHaveBeenCalled();
    expect(lookup).toHaveBeenCalledWith("wakatime.com", { all: true });
  });

  it("fails when Content-Length exceeds 1 MiB before reading", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        200,
        { ok: true },
        { "content-length": String(WAKATIME_MAX_BYTES + 1) },
      ),
    );
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      code: "body_too_large",
      message: "body exceeds 1 MiB",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("fails when accumulated body exceeds 1 MiB", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response("x".repeat(WAKATIME_MAX_BYTES + 1), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "content-length": "10",
          },
        }),
    );
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      code: "body_too_large",
      message: "body exceeds 1 MiB",
    });
  });

  it("aborts after the http/rss request timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchImpl = vi.fn(async (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return jsonResponse(200, last7Days);
    });
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    await client.fetchStats({
      range: "last_7_days",
      include: ["languages"],
      limit: 8,
    });
    expect(timeout).toHaveBeenCalledWith(WAKATIME_TIMEOUT_MS);
  });

  it("pins https to validated addresses without rewriting Host or servername", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const captured = stubPinnedHttpsRequest(last7Days);
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      lookup: publicLookup,
    });
    const payload = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(payload.languages).toBeDefined();
    expect(httpsRequestMock).toHaveBeenCalledTimes(5);
    const firstUrl = httpsRequestMock.mock.calls[0]?.[0] as URL;
    expect(firstUrl).toBeInstanceOf(URL);
    expect(firstUrl.href).toBe(CLOUD_STATS);
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(timeout).toHaveBeenCalledWith(WAKATIME_TIMEOUT_MS);
    for (const call of httpsRequestMock.mock.calls) {
      const url = call[0] as URL;
      const options = call[1] as RequestOptions;
      expect(url.hostname).toBe("wakatime.com");
      expect(url.href).not.toContain("1.1.1.1");
      expect(url.href).not.toContain("heartbeats");
      expect(url.href).not.toContain("durations");
      expect(url.href).not.toContain("api_key");
      expect(options.servername).toBe("wakatime.com");
      const host = headerValue(options.headers, "Host") ?? url.host;
      expect(host).toBe("wakatime.com");
      expect(headerValue(options.headers, "Authorization")).toBe(
        encodeBasicAuthorization(TOKEN),
      );
    }
    expect(captured.url).toBeInstanceOf(URL);
    expect(captured.url?.hostname).toBe("wakatime.com");
    expect(captured.url?.href).not.toContain("1.1.1.1");
  }, 8_000);

  it("reuses the REST cache on a same-run hit", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, last7Days));
    const lookup = vi.fn(publicLookup);
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup,
    });
    const first = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    const second = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(second).toEqual(first);
    expect(fetchImpl).toHaveBeenCalledTimes(5);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it("returns the unsliced dump so include and limit do not drop cache fields", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, last7Days));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    const first = await client.fetchStats({
      range: "last_7_days",
      include: ["languages"],
      limit: 1,
    });
    const second = await client.fetchStats({
      range: "last_7_days",
      include: ["languages", "editors"],
      limit: 8,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(5);
    expect(first.editors).toBeDefined();
    expect(first.projects).toBeDefined();
    expect(first.operating_systems).toBeDefined();
    expect(first.languages).toHaveLength(3);
    expect(second).toEqual(first);
  });

  it("parses best_day, categories, machines, dependencies, range, and digital", async () => {
    const body = {
      data: {
        total_seconds: 100,
        human_readable_total: "1 min 40 secs",
        is_up_to_date: true,
        daily_average: 14.28,
        human_readable_daily_average: "14 secs",
        best_day: {
          date: "2026-08-21",
          text: "1 min 40 secs",
          total_seconds: 100,
        },
        range: "last_7_days",
        human_readable_range: "Last 7 Days",
        start: "2026-08-20T00:00:00Z",
        end: "2026-08-26T23:59:59Z",
        timezone: "UTC",
        categories: [
          {
            name: "Coding",
            total_seconds: 100,
            percent: 100,
            text: "1 min 40 secs",
            digital: "0:01:40",
          },
        ],
        machines: [
          {
            name: "studio",
            machine_name_id: "machine-1",
            total_seconds: 100,
            percent: 100,
            text: "1 min 40 secs",
            digital: "0:01:40",
          },
        ],
        dependencies: [
          {
            name: "zod",
            total_seconds: 20,
            percent: 20,
            text: "20 secs",
            digital: "0:00:20",
          },
        ],
        languages: [
          {
            name: "TypeScript",
            total_seconds: 80,
            percent: 80,
            text: "1 min 20 secs",
            digital: "0:01:20",
          },
          {
            name: "Go",
            total_seconds: 20,
            percent: 20,
            text: "20 secs",
            digital: "0:00:20",
          },
        ],
        editors: [
          {
            name: "Neovim",
            total_seconds: 100,
            percent: 100,
            text: "1 min 40 secs",
            digital: "0:01:40",
          },
        ],
      },
    };
    const fetchImpl = vi.fn(async () => jsonResponse(200, body));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    const payload = await client.fetchStats({
      range: "last_7_days",
      include: ["languages"],
      limit: 1,
    });
    expect(payload.best_day).toEqual({
      date: "2026-08-21",
      text: "1 min 40 secs",
      total_seconds: 100,
    });
    expect(payload.categories?.[0]?.digital).toBe("0:01:40");
    expect(payload.machines?.[0]?.machine_name_id).toBe("machine-1");
    expect(payload.dependencies?.[0]?.name).toBe("zod");
    expect(payload.range).toBe("last_7_days");
    expect(payload.languages).toHaveLength(2);
    expect(payload.editors).toBeDefined();
    expect(payload.languages?.[0]).toMatchObject({
      percent: 80,
      text: "1 min 20 secs",
      digital: "0:01:20",
    });
  });

  it("wraps invalid 200 JSON as fail_widget without throwing ZodError", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { not: "stats" }));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    let thrown: unknown;
    try {
      await client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(WakatimeClientError);
    expect(thrown).not.toBeInstanceOf(ZodError);
    expect(thrown).toMatchObject({
      outcome: "fail_widget",
      status: 200,
      code: "invalid_response",
      message: "WakaTime stats response is invalid",
    });
  });

  it("redacts token and Basic blob from fetch errors", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("Authorization: Basic leaked");
    });
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    let thrown: unknown;
    try {
      await client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(WakatimeClientError);
    const failed = thrown as WakatimeClientError;
    expect(failed.code).toBe("transport");
    const message = failed.message;
    expect(message).not.toContain(TOKEN);
    expect(message).not.toContain(encodeBasicAuthorization(TOKEN));
    expect(message).not.toMatch(/Basic\s+\S+/i);
  });

  it("retries then fails after backoff when is_up_to_date is false", async () => {
    const stale = structuredClone(last7Days) as {
      data: { is_up_to_date: boolean };
    };
    stale.data.is_up_to_date = false;
    const fetchImpl = vi.fn(async () => jsonResponse(200, stale));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
      sleep: async () => {},
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_after_backoff",
      status: 200,
      code: "stale",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("maps 401 to fail_run", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(401));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_run",
      status: 401,
      code: "http_unauthorized",
    });
  });

  it("maps 404 to fail_widget", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(404));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
      code: "http_not_found",
    });
  });

  it.each([
    [403, "http_forbidden"],
    [429, "http_rate_limited"],
    [202, "http_accepted"],
    [500, "http_server"],
  ] as const)(
    "retries then fails after backoff on %s",
    async (status, code) => {
      const fetchImpl = vi.fn(async () => jsonResponse(status));
      const client = createWakatimeClient({
        token: TOKEN,
        apiDomain: "wakatime.com",
        fetch: fetchImpl,
        lookup: publicLookup,
        sleep: async () => {},
      });
      await expect(
        client.fetchStats({
          range: "last_7_days",
          include: ["languages"],
          limit: 8,
        }),
      ).rejects.toMatchObject({
        outcome: "fail_after_backoff",
        status,
        code,
      });
      expect(fetchImpl).toHaveBeenCalledTimes(3);
    },
  );

  it("treats 302 redirect:error as fail_after_backoff", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("unexpected redirect");
    });
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
      sleep: async () => {},
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      outcome: "fail_after_backoff",
      status: 302,
      code: "http_redirect",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("wraps UnsafeApiDomainError as fail_widget without the hostname", async () => {
    const fetchImpl = vi.fn();
    const lookup = vi.fn(publicLookup);
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "localhost",
      fetch: fetchImpl,
      lookup,
    });
    let thrown: unknown;
    try {
      await client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(WakatimeClientError);
    expect(thrown).toMatchObject({
      outcome: "fail_widget",
      code: "unsafe_api_domain",
      message: "api_domain is not allowed",
    });
    const message = (thrown as WakatimeClientError).message;
    expect(message).not.toContain("localhost");
    expect(message).not.toContain("Unsafe api_domain");
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });

  it("emits a run-log call event on success when a logger is injected", async () => {
    const events: RunLogEvent[] = [];
    const fetchImpl = vi.fn(async () => jsonResponse(200, last7Days));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
      logger: (event) => {
        events.push(event);
      },
    });
    await client.fetchStats({
      range: "last_7_days",
      include: ["languages"],
      limit: 8,
    });
    const statsEvents = events.filter(
      (event) => event.path === "/api/v1/users/current/stats/last_7_days",
    );
    expect(statsEvents).toHaveLength(1);
    expect(statsEvents[0]).toMatchObject({
      v: 1,
      src: "profile-bits",
      kind: "call",
      pkg: "integrations",
      integration: "wakatime",
      outcome: "ok",
      status: 200,
      host: "wakatime.com",
      path: "/api/v1/users/current/stats/last_7_days",
    });
    expect(statsEvents[0]?.duration_ms).toEqual(expect.any(Number));
    expect(statsEvents[0]?.duration_ms).toBeGreaterThanOrEqual(0);
    const haystack = JSON.stringify(events);
    expect(haystack).not.toContain(TOKEN);
    expect(haystack).not.toContain("api_key");
    expect(haystack).not.toContain(encodeBasicAuthorization(TOKEN));
    expect(haystack).not.toMatch(/Basic\s+\S+/i);
  });

  it("maps 401 to fail_run and may log a secret-free fail_run call event", async () => {
    const events: RunLogEvent[] = [];
    const fetchImpl = vi.fn(async () => jsonResponse(401));
    const client = createWakatimeClient({
      token: TOKEN,
      apiDomain: "wakatime.com",
      fetch: fetchImpl,
      lookup: publicLookup,
      logger: (event) => {
        events.push(event);
      },
    });
    await expect(
      client.fetchStats({
        range: "last_7_days",
        include: ["languages"],
        limit: 8,
      }),
    ).rejects.toMatchObject({
      name: "WakatimeClientError",
      outcome: "fail_run",
      status: 401,
      code: "http_unauthorized",
    });
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events[0]).toMatchObject({
      kind: "call",
      pkg: "integrations",
      integration: "wakatime",
      outcome: "fail_run",
      status: 401,
      host: "wakatime.com",
      path: "/api/v1/users/current/stats/last_7_days",
    });
    const haystack = JSON.stringify(events);
    expect(haystack).not.toContain(TOKEN);
    expect(haystack).not.toContain("api_key");
    expect(haystack).not.toContain(encodeBasicAuthorization(TOKEN));
    expect(haystack).not.toMatch(/Basic\s+\S+/i);
  });
});
