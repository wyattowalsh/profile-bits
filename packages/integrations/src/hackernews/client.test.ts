import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { assertHackernewsActionToken } from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedHackernewsUrl,
  getSharedHackernewsClient,
  HACKERNEWS_DUMP_TIMEOUT_MS,
  HACKERNEWS_MAX_BYTES,
  HACKERNEWS_ORIGIN,
  HACKERNEWS_STORY_LIMIT,
  HACKERNEWS_STORY_SCAN,
  HACKERNEWS_TIMEOUT_MS,
  HackernewsClient,
  hackernewsItemUrl,
  hackernewsUserUrl,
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

function storyBody(id: number): unknown {
  const story = loadFixture("story.json");
  if (story == null || typeof story !== "object" || Array.isArray(story)) {
    throw new Error("story fixture");
  }
  return { ...story, id, title: `Story ${id}` };
}

function fixtureRouter(): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url === hackernewsUserUrl("pg")) {
      return jsonResponse(loadFixture("user.json"));
    }
    const item =
      /^https:\/\/hacker-news\.firebaseio\.com\/v0\/item\/(\d+)\.json$/.exec(
        url,
      );
    const id = item?.[1];
    if (id === "102") {
      return jsonResponse(loadFixture("comment.json"));
    }
    if (id != null) {
      return jsonResponse(storyBody(Number(id)));
    }
    return jsonResponse({ message: "missing" }, 404);
  });
}

describe("hackernews client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing", () => {
    expect(HACKERNEWS_TIMEOUT_MS).toBe(10_000);
    expect(HACKERNEWS_MAX_BYTES).toBe(1_048_576);
    expect(HACKERNEWS_STORY_LIMIT).toBe(5);
    expect(() => assertHackernewsActionToken(undefined)).not.toThrow();
    expect(() => assertHackernewsActionToken("")).not.toThrow();
    expect(() => assertHackernewsActionToken("   ")).not.toThrow();
    expect(
      () => new HackernewsClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
  });

  it("shares one client per run and keys REST cache on method, url, and params", () => {
    const run = {};
    const fetchMock = fixtureRouter();
    const first = getSharedHackernewsClient(run, { fetch: fetchMock });
    const second = getSharedHackernewsClient(run, { fetch: fetchMock });
    expect(first).toBe(second);
    expect(getSharedHackernewsClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(
      restCacheKey({
        method: "GET",
        url: hackernewsUserUrl("pg"),
        params: {},
      }),
    ).not.toBe(
      restCacheKey({
        method: "GET",
        url: hackernewsItemUrl(101),
        params: {},
      }),
    );
  });

  it("loads the user then up to 5 stories, skipping comments", async () => {
    const fetchMock = fixtureRouter();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new HackernewsClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<HackernewsClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" pg ");
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.user).toEqual({ id: "pg", karma: 155000 });
    expect(dump.stories.map((story) => story.id)).toEqual([
      101, 103, 104, 105, 106,
    ]);
    expect(dump.stories[0]?.title).toBe("Story 101");
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      `${HACKERNEWS_ORIGIN}/v0/user/pg.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/101.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/102.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/103.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/104.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/105.json`,
      `${HACKERNEWS_ORIGIN}/v0/item/106.json`,
    ]);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("pg");
    expect(fetchMock).toHaveBeenCalledTimes(urls.length);
  });

  it("fails the widget for an empty user before any request", async () => {
    const fetchMock = vi.fn();
    const client = new HackernewsClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      name: "HackernewsClientError",
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      const fetchMock = vi.fn(async () => jsonResponse("nope", status));
      const client = new HackernewsClient({ fetch: fetchMock });
      const error = await client.fetchDump("pg").then(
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

  it("maps a null user and invalid json to fail_widget", async () => {
    const empty = new HackernewsClient({
      fetch: vi.fn(async () => jsonResponse(null)),
    });
    await expect(empty.fetchDump("pg")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    const invalid = new HackernewsClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("pg")).rejects.toThrow(/invalid json/);
  });

  it("rejects a body over 1 MiB and a redirect failure", async () => {
    const oversized = new HackernewsClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(HACKERNEWS_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("pg")).rejects.toThrow(/1 MiB/);

    const cancel = vi.fn();
    const longBody = new HackernewsClient({
      fetch: vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(HACKERNEWS_MAX_BYTES + 1));
              },
              cancel,
            }),
          ),
      ),
    });
    await expect(longBody.fetchDump("pg")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("1 MiB"),
    });
    expect(cancel).toHaveBeenCalledOnce();

    const redirected = new HackernewsClient({
      fetch: vi.fn(async () => {
        throw new TypeError("redirect");
      }),
    });
    await expect(redirected.fetchDump("pg")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
  });

  it("stops after the story scan cap when early items are not stories", async () => {
    const ids = Array.from(
      { length: HACKERNEWS_STORY_SCAN + 1 },
      (_, index) => index + 1,
    );
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/user/scan.json")) {
        return jsonResponse({ id: "scan", karma: 3, submitted: ids });
      }
      return jsonResponse({
        id: 1,
        type: "comment",
        text: "nope",
      });
    });
    const client = new HackernewsClient({ fetch: fetchMock });
    const dump = await client.fetchDump("scan");
    expect(dump.stories).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1 + HACKERNEWS_STORY_SCAN);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).not.toContain(hackernewsItemUrl(HACKERNEWS_STORY_SCAN + 1));
  });

  it("returns completed stories when the shared dump deadline expires", async () => {
    const deadline = new AbortController();
    const normalTimeout = AbortSignal.timeout.bind(AbortSignal);
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation((duration) =>
        duration === HACKERNEWS_DUMP_TIMEOUT_MS
          ? deadline.signal
          : normalTimeout(duration),
      );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "pg", submitted: [1, 2, 3] }))
      .mockResolvedValueOnce(jsonResponse(storyBody(1)))
      .mockImplementationOnce((_url: string, init: RequestInit) => {
        expect(init.signal?.aborted).toBe(false);
        deadline.abort(
          new DOMException("dump deadline expired", "TimeoutError"),
        );
        expect(init.signal?.aborted).toBe(true);
        return new Promise<Response>(() => {});
      });
    try {
      const dump = await new HackernewsClient({ fetch: fetchMock }).fetchDump(
        "pg",
      );
      expect(dump.stories.map(({ id }) => id)).toEqual([1]);
      expect(timeout.mock.calls).toEqual([
        [HACKERNEWS_DUMP_TIMEOUT_MS],
        [HACKERNEWS_TIMEOUT_MS],
        [HACKERNEWS_TIMEOUT_MS],
        [HACKERNEWS_TIMEOUT_MS],
      ]);
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        hackernewsUserUrl("pg"),
        hackernewsItemUrl(1),
        hackernewsItemUrl(2),
      ]);
    } finally {
      timeout.mockRestore();
    }
  });

  it("rejects when the shared deadline expires before a story completes", async () => {
    const deadline = new AbortController();
    const reason = new DOMException("dump deadline expired", "TimeoutError");
    const normalTimeout = AbortSignal.timeout.bind(AbortSignal);
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation((duration) =>
        duration === HACKERNEWS_DUMP_TIMEOUT_MS
          ? deadline.signal
          : normalTimeout(duration),
      );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "pg", submitted: [1, 2] }))
      .mockImplementationOnce(() => {
        deadline.abort(reason);
        return new Promise<Response>(() => {});
      });
    try {
      const client = new HackernewsClient({ fetch: fetchMock });
      await expect(client.fetchDump("pg")).rejects.toMatchObject({
        outcome: "fail_widget",
        message: "hackernews dump timed out — fail_widget",
        cause: reason,
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      timeout.mockRestore();
    }
  });

  it("propagates caller cancellation even after a story has completed", async () => {
    const caller = new AbortController();
    const reason = new Error("caller canceled scan");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "pg", submitted: [1, 2, 3] }))
      .mockResolvedValueOnce(jsonResponse(storyBody(1)))
      .mockImplementationOnce(() => {
        caller.abort(reason);
        return new Promise<Response>(() => {});
      });
    const client = new HackernewsClient({
      fetch: fetchMock,
      signal: caller.signal,
    });
    await expect(client.fetchDump("pg")).rejects.toBe(reason);
    await expect(client.fetchDump("pg")).rejects.toBe(reason);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("preserves the first provider failure after a story has completed", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "pg", submitted: [1, 2, 3] }))
      .mockResolvedValueOnce(jsonResponse(storyBody(1)))
      .mockResolvedValueOnce(
        jsonResponse({ reason: "too many requests" }, 429),
      );
    const client = new HackernewsClient({ fetch: fetchMock });
    await expect(client.fetchDump("pg")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 429,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("pins the origin and refuses REST /languages", () => {
    expect(() =>
      assertPinnedHackernewsUrl(
        "http://hacker-news.firebaseio.com/v0/user/pg.json",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedHackernewsUrl("https://example.com/v0/user/pg.json"),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
    expect(hackernewsUserUrl("a/b")).toBe(
      `${HACKERNEWS_ORIGIN}/v0/user/a%2Fb.json`,
    );
  });
});
