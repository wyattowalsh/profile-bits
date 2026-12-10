import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  PUBDEV_MAX_BYTES,
  PUBDEV_TIMEOUT_MS,
} from "../../../core/src/catalog/pubdev.ts";
import {
  assertPubdevActionToken,
  pubdevAuthorizationHeader,
  pubdevRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedPubdevUrl,
  classifyPubdevHttp,
  createPubdevClient,
  getSharedPubdevClient,
  PUBDEV_USER_AGENT,
  PubdevClient,
  pubdevPackageUrl,
  pubdevScoreUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  detail: {
    name: "http",
    latest: {
      version: "1.2.0",
      pubspec: {
        description: " HTTP client ",
        extra: true,
      },
    },
  },
  score: {
    grantedPoints: 80,
    maxPoints: 100,
    likeCount: 5,
  },
};

const EXPECTED = {
  name: "http",
  version: "1.2.0",
  description: "HTTP client",
  score: 80,
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { "content-type": "application/json", ...headers },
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

function router(status = 200): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.endsWith("/score")) {
      return jsonResponse(RAW.score, status);
    }
    return jsonResponse(RAW.detail, status);
  });
}

describe("pubdev client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(PUBDEV_TIMEOUT_MS).toBe(10_000);
    expect(PUBDEV_MAX_BYTES).toBe(1_048_576);
    expect(PUBDEV_USER_AGENT).toBe("profile-bits");
    expect(pubdevRequiresAuthorization()).toBe(false);
    expect(pubdevAuthorizationHeader()).toEqual({});
    expect("Authorization" in pubdevAuthorizationHeader()).toBe(false);
    expect(() => assertPubdevActionToken(undefined)).not.toThrow();
    expect(() => assertPubdevActionToken("")).not.toThrow();
    expect(() => assertPubdevActionToken("   ")).not.toThrow();
    expect(() => new PubdevClient({ token: "", fetch: vi.fn() })).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedPubdevClient(run, { fetch: fetchMock });
    const second = getSharedPubdevClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedPubdevClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createPubdevClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new PubdevClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<PubdevClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" http ");
      expect(timeout).toHaveBeenCalledTimes(2);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual(
      [pubdevPackageUrl("http"), pubdevScoreUrl("http")].filter(
        (url) => url !== undefined,
      ),
    );
    expect(urls[0]).toBe("https://pub.dev/api/packages/http");
    expect(urls[1]).toBe("https://pub.dev/api/packages/http/score");
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.body).toBeUndefined();
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("http");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new PubdevClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "PubdevClientError",
    });
    await expect(client.fetchDump("Phoenix")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new PubdevClient({ fetch: fetchMock });
      await expect(client.fetchDump("http")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyPubdevHttp(status)).toBe("fail_widget");
    }
    expect(classifyPubdevHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new PubdevClient({ fetch: redirecting }).fetchDump("http"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new PubdevClient({ fetch: timingOut }).fetchDump("http"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new PubdevClient({ fetch: oversized }).fetchDump("http"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() =>
      assertPinnedPubdevUrl("https://pub.dev/api/packages/http"),
    ).not.toThrow();
    expect(() =>
      assertPinnedPubdevUrl("http://pub.dev/api/packages/http"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedPubdevUrl("https://evil.example/api/packages/http"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedPubdevUrl("https://user:pass@pub.dev/api/packages/http"),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedPubdevUrl("https://pub.dev/api/packages/http#x"),
    ).toThrow(/pinned url/);
    expect(() => assertPinnedPubdevUrl("https://pub.dev/nope")).toThrow(
      /pinned path|pinned query/,
    );
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new PubdevClient({ fetch: fetchMock });
    await expect(client.fetchDump("http")).rejects.toThrow(/invalid json/);
  });
});
