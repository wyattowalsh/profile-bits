import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  assertBlueskyActionToken,
  blueskyAuthorizationHeader,
  blueskyRequiresAuthorization,
  isBlueskyTokenMissing,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedBlueskyUrl,
  BLUESKY_MAX_BYTES,
  BLUESKY_ORIGIN,
  BLUESKY_POST_LIMIT,
  BLUESKY_TIMEOUT_MS,
  BlueskyClient,
  blueskyFeedUrl,
  blueskyProfileUrl,
  getSharedBlueskyClient,
  restCacheKey,
} from "./client.js";
import { loadFixture } from "./loadFixture.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const ACTOR = "alice.bsky.social";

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
    if (url === blueskyProfileUrl(ACTOR)) {
      return jsonResponse(loadFixture("profile.json"));
    }
    if (url === blueskyFeedUrl(ACTOR)) {
      return jsonResponse(loadFixture("feed.json"));
    }
    return jsonResponse({ message: "missing" }, 404);
  });
}

describe("bluesky client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing", () => {
    expect(BLUESKY_TIMEOUT_MS).toBe(10_000);
    expect(BLUESKY_MAX_BYTES).toBe(1_048_576);
    expect(BLUESKY_POST_LIMIT).toBe(5);
    expect(blueskyRequiresAuthorization()).toBe(false);
    expect(isBlueskyTokenMissing(undefined)).toBe(true);
    expect(isBlueskyTokenMissing("   ")).toBe(true);
    expect(isBlueskyTokenMissing("secret")).toBe(false);
    expect(blueskyAuthorizationHeader("secret")).toEqual({});
    expect(() => assertBlueskyActionToken(undefined)).not.toThrow();
    expect(() => assertBlueskyActionToken("")).not.toThrow();
    expect(() => assertBlueskyActionToken("   ")).not.toThrow();
    expect(
      () => new BlueskyClient({ token: "", fetch: vi.fn() }),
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
    const first = getSharedBlueskyClient(run, { fetch: fetchMock });
    const second = getSharedBlueskyClient(run, { fetch: fetchMock });
    expect(first).toBe(second);
    expect(getSharedBlueskyClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(
      restCacheKey({
        method: "GET",
        url: `${BLUESKY_ORIGIN}/xrpc/app.bsky.actor.getProfile`,
        params: { actor: ACTOR },
      }),
    ).not.toBe(
      restCacheKey({
        method: "GET",
        url: `${BLUESKY_ORIGIN}/xrpc/app.bsky.feed.getAuthorFeed`,
        params: { actor: ACTOR, limit: "5" },
      }),
    );
  });

  it("loads the profile then the author feed without Authorization", async () => {
    const fetchMock = fixtureRouter();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new BlueskyClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<BlueskyClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(` ${ACTOR} `);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.profile).toEqual({
      handle: ACTOR,
      displayName: "Alice",
      avatar:
        "https://cdn.bsky.app/img/avatar/plain/did:plc:example/avatar.jpg",
      followersCount: 1200,
      followsCount: 30,
      postsCount: 0,
    });
    expect(dump.posts).toEqual([
      {
        text: "Hello sky",
        createdAt: "2024-05-01T12:00:00.000Z",
        likeCount: 4,
      },
      {
        text: "Second post",
        createdAt: "2024-05-02T08:00:00.000Z",
        likeCount: 0,
      },
    ]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      `${BLUESKY_ORIGIN}/xrpc/app.bsky.actor.getProfile?actor=${ACTOR}`,
      `${BLUESKY_ORIGIN}/xrpc/app.bsky.feed.getAuthorFeed?actor=${ACTOR}&limit=5`,
    ]);
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      expect(Object.keys(headers)).not.toContain("Authorization");
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump(ACTOR);
    expect(fetchMock).toHaveBeenCalledTimes(urls.length);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new BlueskyClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      name: "BlueskyClientError",
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      const fetchMock = vi.fn(async () => jsonResponse("nope", status));
      const client = new BlueskyClient({ fetch: fetchMock });
      const error = await client.fetchDump(ACTOR).then(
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

  it("maps a missing handle and invalid json to fail_widget", async () => {
    const empty = new BlueskyClient({
      fetch: vi.fn(async () => jsonResponse(null)),
    });
    await expect(empty.fetchDump(ACTOR)).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    const noHandle = vi.fn(async () => jsonResponse({ did: "did:plc:x" }));
    const missing = new BlueskyClient({ fetch: noHandle });
    await expect(missing.fetchDump(ACTOR)).rejects.toThrow(/empty identity/);
    expect(noHandle).toHaveBeenCalledTimes(1);
    const invalid = new BlueskyClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump(ACTOR)).rejects.toThrow(/invalid json/);
  });

  it("rejects a body over 1 MiB and a redirect failure", async () => {
    const oversized = new BlueskyClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(BLUESKY_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump(ACTOR)).rejects.toThrow(/1 MiB/);

    const cancel = vi.fn();
    const longBody = new BlueskyClient({
      fetch: vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(BLUESKY_MAX_BYTES + 1));
              },
              cancel,
            }),
          ),
      ),
    });
    await expect(longBody.fetchDump(ACTOR)).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("1 MiB"),
    });
    expect(cancel).toHaveBeenCalledOnce();

    const redirected = new BlueskyClient({
      fetch: vi.fn(async () => {
        throw new TypeError("redirect");
      }),
    });
    await expect(redirected.fetchDump(ACTOR)).rejects.toMatchObject({
      outcome: "fail_widget",
    });
  });

  it("pins https AppView paths and refuses REST /languages", () => {
    expect(blueskyProfileUrl(ACTOR)).toBe(
      `${BLUESKY_ORIGIN}/xrpc/app.bsky.actor.getProfile?actor=${ACTOR}`,
    );
    expect(blueskyFeedUrl(ACTOR)).toBe(
      `${BLUESKY_ORIGIN}/xrpc/app.bsky.feed.getAuthorFeed?actor=${ACTOR}&limit=5`,
    );
    expect(blueskyProfileUrl("a/b")).toBe(
      `${BLUESKY_ORIGIN}/xrpc/app.bsky.actor.getProfile?actor=a%2Fb`,
    );
    expect(() =>
      assertPinnedBlueskyUrl(
        "http://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=alice.bsky.social",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedBlueskyUrl(
        "https://example.com/xrpc/app.bsky.actor.getProfile?actor=alice.bsky.social",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedBlueskyUrl(
        "https://user:pass@public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=alice.bsky.social",
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertPinnedBlueskyUrl(
        `${BLUESKY_ORIGIN}/xrpc/app.bsky.feed.getAuthorFeed?actor=${ACTOR}&limit=9`,
      ),
    ).toThrow(/fail_widget/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
    expect(() => blueskyProfileUrl("   ")).toThrow(/empty identity/);
  });
});
