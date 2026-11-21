import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  CODEWARS_MAX_BYTES,
  CODEWARS_TIMEOUT_MS,
} from "../../../core/src/catalog/codewars.ts";
import {
  codewarsAuthorizationHeader,
  codewarsRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedCodewarsUrl,
  CODEWARS_USER_AGENT,
  CodewarsClientError,
  classifyCodewarsHttp,
  codewarsUserUrl,
  createCodewarsClient,
  getSharedCodewarsClient,
} from "./client.js";
import { parseCodewarsDump } from "./payload.js";

const SAMPLE = {
  username: "some_user",
  name: "Some Person",
  honor: 544,
  clan: "some clan",
  leaderboardPosition: 134,
  skills: ["ruby"],
  ranks: {
    overall: { rank: -3, name: "3 kyu", color: "blue", score: 2116 },
    languages: {
      javascript: { rank: -3, name: "3 kyu", color: "blue", score: 1819 },
    },
  },
  codeChallenges: { totalAuthored: 3, totalCompleted: 230 },
  unexpected: true,
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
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

describe("codewars client", () => {
  it("keeps auth none and omits Authorization", () => {
    expect(codewarsRequiresAuthorization()).toBe(false);
    expect(codewarsAuthorizationHeader()).toEqual({});
    expect("Authorization" in codewarsAuthorizationHeader()).toBe(false);
  });

  it("GETs the pinned user URL with a 10s abort and redirect error", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const client = createCodewarsClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" some_user ");
    expect(dump).toEqual(SAMPLE);
    expect(parseCodewarsDump(dump)).toBe(dump);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://www.codewars.com/api/v1/users/some_user");
    expect(url).toBe(codewarsUserUrl("some_user"));
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(CODEWARS_TIMEOUT_MS);
    expect(CODEWARS_TIMEOUT_MS).toBe(10_000);
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe(CODEWARS_USER_AGENT);
    expect(headers.Authorization).toBeUndefined();
    timeout.mockRestore();
  });

  it("shares one client and does not refetch a cached user", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const run = {};
    const first = getSharedCodewarsClient(run, { fetch: fetchMock });
    const second = getSharedCodewarsClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    await first.fetchDump("some_user");
    await first.fetchDump("some_user");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not send HTTP for an invalid user", async () => {
    const fetchMock = vi.fn();
    const client = createCodewarsClient({ fetch: fetchMock });
    for (const user of [
      "",
      "   ",
      "https://evil.example/pwn",
      "some_user/completed",
      "../admin",
      "a/b",
      "name:port",
      "has space",
    ]) {
      await expect(client.fetchDump(user)).rejects.toMatchObject({
        name: "CodewarsClientError",
        outcome: "fail_widget",
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([404, 401, 403, 429])(
    "fails the widget on HTTP %s",
    async (status) => {
      expect(classifyCodewarsHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ message: "no" }, status),
      );
      const client = createCodewarsClient({ fetch: fetchMock });
      await expect(client.fetchDump("some_user")).rejects.toMatchObject({
        name: "CodewarsClientError",
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("fails the widget on a redirect response and does not follow it", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("evil.example")) {
        return jsonResponse(SAMPLE);
      }
      return new Response(null, {
        status: 302,
        headers: { location: "https://evil.example/users/some_user" },
      });
    });
    const client = createCodewarsClient({ fetch: fetchMock });
    await expect(client.fetchDump("some_user")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyCodewarsHttp(302)).toBe("fail_widget");
  });

  it("fails the widget when fetch throws on redirect", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("unexpected redirect");
    });
    const client = createCodewarsClient({ fetch: fetchMock });
    await expect(client.fetchDump("some_user")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codewars redirect — fail_widget",
    });
  });

  it("fails the widget on abort timeout", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      );
    });
    const client = createCodewarsClient({ fetch: fetchMock });
    await expect(client.fetchDump("some_user")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codewars timeout — fail_widget",
    });
  });

  it("fails the widget when content-length exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "content-length": String(CODEWARS_MAX_BYTES + 1) },
        }),
    );
    const client = createCodewarsClient({ fetch: fetchMock });
    await expect(client.fetchDump("some_user")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
    expect(CODEWARS_MAX_BYTES).toBe(1_048_576);
  });

  it("fails the widget when the body exceeds 1 MiB", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(CODEWARS_MAX_BYTES + 1));
        controller.close();
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const client = createCodewarsClient({ fetch: fetchMock });
    await expect(client.fetchDump("some_user")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
  });

  it("fails the widget on invalid json and a user object without username", async () => {
    const badJson = vi.fn(async () => new Response("nope", { status: 200 }));
    await expect(
      createCodewarsClient({ fetch: badJson }).fetchDump("some_user"),
    ).rejects.toBeInstanceOf(CodewarsClientError);
    const missing = vi.fn(async () => jsonResponse({ honor: 1 }));
    await expect(
      createCodewarsClient({ fetch: missing }).fetchDump("some_user"),
    ).rejects.toMatchObject({ message: "codewars invalid dump — fail_widget" });
    expect(parseCodewarsDump([])).toBeNull();
    expect(parseCodewarsDump({ username: "" })).toBeNull();
  });

  it("rejects urls that are not the pinned users path", () => {
    expect(() =>
      assertPinnedCodewarsUrl("http://www.codewars.com/api/v1/users/a"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedCodewarsUrl("https://evil.example/api/v1/users/a"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedCodewarsUrl(
        "https://www.codewars.com/api/v1/users/a/code-challenges/completed",
      ),
    ).toThrow(/pinned path/);
    expect(
      assertPinnedCodewarsUrl("https://www.codewars.com/api/v1/users/some_user")
        .pathname,
    ).toBe("/api/v1/users/some_user");
  });
});
