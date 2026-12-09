import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { assertDevtoActionToken } from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedDevtoUrl,
  DEVTO_ARTICLE_LIMIT,
  DEVTO_FAIL_WIDGET_STATUSES,
  DEVTO_MAX_BYTES,
  DEVTO_ORIGIN,
  DEVTO_TIMEOUT_MS,
  DevtoClient,
  devtoArticlesUrl,
  devtoUserUrl,
  getSharedDevtoClient,
  restCacheKey,
} from "./client.js";
import { loadFixture } from "./loadFixture.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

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

function fixtureRouter(): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url === devtoUserUrl("ben")) {
      return jsonResponse(loadFixture("user.json"));
    }
    if (url === devtoArticlesUrl("ben")) {
      return jsonResponse(loadFixture("articles.json"));
    }
    return jsonResponse({ message: "missing" }, 404);
  });
}

describe("devto client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing", () => {
    expect(DEVTO_TIMEOUT_MS).toBe(10_000);
    expect(DEVTO_MAX_BYTES).toBe(1_048_576);
    expect(DEVTO_ARTICLE_LIMIT).toBe(5);
    expect(DEVTO_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
    expect(() => assertDevtoActionToken(undefined)).not.toThrow();
    expect(() => assertDevtoActionToken("")).not.toThrow();
    expect(() => assertDevtoActionToken("   ")).not.toThrow();
    expect(() => new DevtoClient({ token: "", fetch: vi.fn() })).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toMatch(/Authorization\s*:/);
  });

  it("shares one client per run and keys REST cache on method, url, and params", () => {
    const run = {};
    const fetchMock = fixtureRouter();
    const first = getSharedDevtoClient(run, { fetch: fetchMock });
    const second = getSharedDevtoClient(run, { fetch: fetchMock });
    expect(first).toBe(second);
    expect(getSharedDevtoClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(
      restCacheKey({
        method: "GET",
        url: `${DEVTO_ORIGIN}/api/users/by_username`,
        params: { url: "ben" },
      }),
    ).not.toBe(
      restCacheKey({
        method: "GET",
        url: `${DEVTO_ORIGIN}/api/articles`,
        params: { per_page: "5", username: "ben" },
      }),
    );
  });

  it("loads the identity then five articles without Authorization", async () => {
    const fetchMock = fixtureRouter();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new DevtoClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<DevtoClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" ben ");
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.user).toEqual({
      id: 10,
      username: "ben",
      name: "Ben Halpern",
    });
    expect(dump.articles).toEqual([
      {
        id: 1,
        title: "Hello Dev",
        url: "https://dev.to/ben/hello-dev",
        reactions: 12,
      },
      { id: 2, title: "Zero", reactions: 0 },
      { id: 4, title: "Positive only" },
      { id: 5, title: "Fourth", reactions: 4 },
      { id: 6, title: "Fifth", reactions: 5 },
    ]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      `${DEVTO_ORIGIN}/api/users/by_username?url=ben`,
      `${DEVTO_ORIGIN}/api/articles?username=ben&per_page=5`,
    ]);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("ben");
    expect(fetchMock).toHaveBeenCalledTimes(urls.length);
  });

  it("fails the widget for an empty user before any request", async () => {
    const fetchMock = vi.fn();
    const client = new DevtoClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      name: "DevtoClientError",
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(DEVTO_FAIL_WIDGET_STATUSES)(
    "maps HTTP %s to fail_widget",
    async (status) => {
      const fetchMock = vi.fn(async () => jsonResponse("nope", status));
      const client = new DevtoClient({ fetch: fetchMock });
      const error = await client.fetchDump("ben").then(
        () => {
          throw new Error("expected fail_widget");
        },
        (cause: unknown) => cause,
      );
      expect(error).toMatchObject({ outcome: "fail_widget", status });
      expect(error).not.toMatchObject({ outcome: "fail_job" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty identity and invalid json to fail_widget", async () => {
    const empty = new DevtoClient({
      fetch: vi.fn(async () => jsonResponse(null)),
    });
    await expect(empty.fetchDump("ben")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    const blank = new DevtoClient({
      fetch: vi.fn(async () => jsonResponse({})),
    });
    await expect(blank.fetchDump("ben")).rejects.toThrow(/empty identity/);
    const invalid = new DevtoClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("ben")).rejects.toThrow(/invalid json/);
  });

  it("fails the widget when articles are not a list or return 404", async () => {
    const missing = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === devtoUserUrl("ben")) {
        return jsonResponse(loadFixture("user.json"));
      }
      return jsonResponse("missing", 404);
    });
    const missingClient = new DevtoClient({ fetch: missing });
    await expect(missingClient.fetchDump("ben")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
    });
    expect(missing).toHaveBeenCalledTimes(2);

    const invalid = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === devtoUserUrl("ben")) {
        return jsonResponse(loadFixture("user.json"));
      }
      return jsonResponse({ error: "nope" });
    });
    const invalidClient = new DevtoClient({ fetch: invalid });
    await expect(invalidClient.fetchDump("ben")).rejects.toThrow(
      /invalid articles/,
    );
    expect(invalid).toHaveBeenCalledTimes(2);
  });

  it("accepts an empty article list when the identity is present", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === devtoUserUrl("ben")) {
        return jsonResponse({ username: "ben" });
      }
      return jsonResponse([]);
    });
    const client = new DevtoClient({ fetch: fetchMock });
    await expect(client.fetchDump("ben")).resolves.toEqual({
      user: { username: "ben" },
      articles: [],
    });
  });

  it("rejects a body over 1 MiB and a redirect failure", async () => {
    const oversized = new DevtoClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(DEVTO_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("ben")).rejects.toThrow(/1 MiB/);

    const cancel = vi.fn();
    const longBody = new DevtoClient({
      fetch: vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(DEVTO_MAX_BYTES + 1));
              },
              cancel,
            }),
          ),
      ),
    });
    await expect(longBody.fetchDump("ben")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("1 MiB"),
    });
    expect(cancel).toHaveBeenCalledOnce();

    const redirected = new DevtoClient({
      fetch: vi.fn(async () => {
        throw new TypeError("redirect");
      }),
    });
    await expect(redirected.fetchDump("ben")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
  });

  it("pins https dev.to paths and refuses REST /languages", () => {
    expect(devtoUserUrl("ben")).toBe(
      "https://dev.to/api/users/by_username?url=ben",
    );
    expect(devtoArticlesUrl("ben")).toBe(
      "https://dev.to/api/articles?username=ben&per_page=5",
    );
    expect(devtoUserUrl("a/b")).toBe(
      "https://dev.to/api/users/by_username?url=a%2Fb",
    );
    expect(() =>
      assertPinnedDevtoUrl("http://dev.to/api/users/by_username?url=ben"),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedDevtoUrl("https://example.com/api/users/by_username?url=ben"),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedDevtoUrl(
        "https://user:pass@dev.to/api/users/by_username?url=ben",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedDevtoUrl(
        "https://dev.to/api/users/by_username?url=ben&page=2",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedDevtoUrl(
        "https://dev.to/api/articles?username=ben&per_page=6",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
