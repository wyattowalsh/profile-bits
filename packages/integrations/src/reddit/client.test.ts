import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { HTTP_MAX_BYTES } from "../http/ssrf.js";
import { assertRedditActionToken } from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedRedditUrl,
  classifyRedditHttp,
  createRedditClient,
  getSharedRedditClient,
  REDDIT_MAX_BYTES,
  REDDIT_TIMEOUT_MS,
  REDDIT_USER_AGENT,
  RedditClientError,
  redditAboutUrl,
  redditSubmittedUrl,
  restCacheKey,
} from "./client.js";
import { loadFixture } from "./loadFixture.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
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
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    expect(init?.method).toBe("GET");
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const headers = init?.headers as Record<string, string>;
    expect(headers["User-Agent"]).toBe(REDDIT_USER_AGENT);
    expect(headers.Authorization).toBeUndefined();
    const url = new URL(requestUrl(input));
    if (url.pathname === "/user/spez/about.json") {
      return jsonResponse(loadFixture("about.json"));
    }
    if (url.pathname === "/user/spez/submitted.json") {
      return jsonResponse(loadFixture("submitted.json"));
    }
    return jsonResponse({ message: "not found" }, 404);
  });
}

describe("reddit client (mocked HTTP)", () => {
  it("asserts tokens as auth none", () => {
    expect(() => assertRedditActionToken(undefined)).not.toThrow();
    expect(() => assertRedditActionToken("")).not.toThrow();
    expect(() => assertRedditActionToken("   ")).not.toThrow();
    expect(REDDIT_USER_AGENT).toBe("profile-bits");
    expect(REDDIT_TIMEOUT_MS).toBe(10_000);
    expect(REDDIT_MAX_BYTES).toBe(HTTP_MAX_BYTES);
    expect(REDDIT_MAX_BYTES).toBe(1_048_576);
  });

  it("shares one client instance per run", () => {
    const run = {};
    const fetchMock = fixtureRouter();
    const first = getSharedRedditClient(run, { fetch: fetchMock });
    const second = getSharedRedditClient(run, { fetch: fetchMock });
    expect(first).toBe(second);
    expect(first.scopes).toEqual([]);
  });

  it("loads about.json then submitted.json when about has no posts", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = fixtureRouter();
    const client = createRedditClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" spez ");
    expect(timeout).toHaveBeenCalledWith(REDDIT_TIMEOUT_MS);
    const paths = fetchMock.mock.calls.map(
      (call) => new URL(requestUrl(call[0] as RequestInfo | URL)).pathname,
    );
    expect(paths).toEqual([
      "/user/spez/about.json",
      "/user/spez/submitted.json",
    ]);
    expect(redditAboutUrl("spez")).toBe(
      "https://www.reddit.com/user/spez/about.json",
    );
    expect(redditSubmittedUrl("spez")).toBe(
      "https://www.reddit.com/user/spez/submitted.json",
    );
    expect(dump.about).toMatchObject({
      data: { name: "spez", comment_karma: 0, extra: true },
    });
    expect(dump.posts.map((post) => post.title)).toEqual([
      "Hello profile-bits",
      "Second",
    ]);
    expect(dump.posts[0]?.extra).toBe(true);
    expect(dump.posts[1]?.score).toBe(0);
    timeout.mockRestore();
  });

  it("does not refetch a cached user", async () => {
    const fetchMock = fixtureRouter();
    const client = createRedditClient({ fetch: fetchMock });
    await client.fetchDump("spez");
    const firstCalls = fetchMock.mock.calls.length;
    await client.fetchDump("spez");
    expect(fetchMock.mock.calls.length).toBe(firstCalls);
    expect(
      restCacheKey({
        method: "GET",
        url: redditAboutUrl("spez"),
        params: {},
        auth: "none",
        headers: {
          Accept: "application/json",
          "User-Agent": REDDIT_USER_AGENT,
        },
      }),
    ).toContain("none");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(redditAboutUrl("spez"));
  });

  it("uses an about.json posts array and skips submitted.json", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        kind: "t2",
        data: {
          name: "spez",
          total_karma: 3,
          posts: [{ title: "Already here", score: 1, extra: true }],
        },
      }),
    );
    const client = createRedditClient({ fetch: fetchMock });
    const dump = await client.fetchDump("spez");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/about.json");
    expect(dump.posts).toEqual([
      { title: "Already here", score: 1, extra: true },
    ]);
  });

  it("fills an empty posts array when submitted.json has no children", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(requestUrl(input));
      if (url.pathname.endsWith("/about.json")) {
        return jsonResponse({ data: { name: "spez", link_karma: 1 } });
      }
      return jsonResponse({ kind: "Listing", data: { children: [] } });
    });
    const client = createRedditClient({ fetch: fetchMock });
    const dump = await client.fetchDump("spez");
    expect(dump.posts).toEqual([]);
  });

  it("fails the widget on 404, 401, 403, and 429", async () => {
    for (const status of [404, 401, 403, 429]) {
      expect(classifyRedditHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ message: "no" }, status),
      );
      const client = createRedditClient({ fetch: fetchMock });
      await expect(client.fetchDump("spez")).rejects.toMatchObject({
        name: "RedditClientError",
        outcome: "fail_widget",
        status,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/about.json");
    }
  });

  it("fails the widget on a 302 and does not follow it", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/user/spez/about.json" },
        }),
    );
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyRedditHttp(302)).toBe("fail_widget");
  });

  it("fails the widget on abort timeout", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      );
    });
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "reddit timeout — fail_widget",
    });
  });

  it("fails the widget when submitted.json is forbidden", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(requestUrl(input));
      if (url.pathname.endsWith("/about.json")) {
        return jsonResponse({ data: { name: "spez", link_karma: 1 } });
      }
      return jsonResponse({ message: "no" }, 403);
    });
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 403,
    });
  });

  it("fails the widget on redirect: error", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.redirect).toBe("error");
        throw new TypeError("unexpected redirect");
      },
    );
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    await expect(client.fetchDump("spez")).rejects.toThrow(
      /reddit redirect — fail_widget/,
    );
  });

  it("does not read a body whose content-length exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(async () => {
      const body = new ReadableStream<Uint8Array>({
        pull() {
          throw new Error("oversize body must not be read");
        },
      });
      return new Response(body, {
        status: 200,
        headers: { "content-length": String(REDDIT_MAX_BYTES + 1) },
      });
    });
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    await expect(client.fetchDump("spez")).rejects.toThrow(/1 MiB/);
  });

  it("fails the widget when a chunked body exceeds 1 MiB", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(REDDIT_MAX_BYTES + 1));
        controller.close();
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "reddit body exceeds 1 MiB — fail_widget",
    });
  });

  it("does not send HTTP for an invalid user", async () => {
    const fetchMock = vi.fn();
    const client = createRedditClient({ fetch: fetchMock });
    for (const user of [
      "",
      "   ",
      "ab",
      "https://www.reddit.com/user/spez",
      "spez/about",
      "../admin",
      "spez@evil",
    ]) {
      await expect(client.fetchDump(user)).rejects.toBeInstanceOf(
        RedditClientError,
      );
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pins https://www.reddit.com user json paths", () => {
    expect(assertPinnedRedditUrl(redditAboutUrl("spez")).hostname).toBe(
      "www.reddit.com",
    );
    expect(() =>
      assertPinnedRedditUrl("http://www.reddit.com/user/spez/about.json"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedRedditUrl("https://reddit.com/user/spez/about.json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedRedditUrl("https://evil.example/user/spez/about.json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedRedditUrl(
        "https://user:pass@www.reddit.com/user/spez/about.json",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedRedditUrl(
        "https://www.reddit.com/user/spez/about.json?raw_json=1",
      ),
    ).toThrow(/pinned url/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });

  it("fails the widget when about.json has no user name", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ data: { link_karma: 1 } }),
    );
    const client = createRedditClient({ fetch: fetchMock });
    await expect(client.fetchDump("spez")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
  });
});
