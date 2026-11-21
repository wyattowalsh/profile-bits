import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  LOBSTERS_MAX_BYTES,
  LOBSTERS_TIMEOUT_MS,
} from "../../../core/src/catalog/lobsters.ts";
import {
  lobstersAuthorizationHeader,
  lobstersRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedLobstersUrl,
  classifyLobstersHttp,
  createLobstersClient,
  getSharedLobstersClient,
  LOBSTERS_USER_AGENT,
  LobstersClientError,
  lobstersUserUrl,
} from "./client.js";
import { parseLobstersDump } from "./payload.js";

const SAMPLE = {
  username: "jcs",
  created_at: "2012-01-01T00:00:00.000-05:00",
  is_admin: false,
  is_moderator: true,
  karma: 1234,
  about: "<p>hi</p>",
  invited_by_user: "alice",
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

describe("lobsters client", () => {
  it("keeps auth none and omits Authorization", () => {
    expect(lobstersRequiresAuthorization()).toBe(false);
    expect(lobstersAuthorizationHeader()).toEqual({});
    expect("Authorization" in lobstersAuthorizationHeader()).toBe(false);
  });

  it("GETs the pinned user URL with a 10s abort and redirect error", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const client = createLobstersClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" jcs ");
    expect(dump).toEqual(SAMPLE);
    expect(parseLobstersDump(dump)).toBe(dump);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://lobste.rs/~jcs.json");
    expect(url).toBe(lobstersUserUrl("jcs"));
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(LOBSTERS_TIMEOUT_MS);
    expect(LOBSTERS_TIMEOUT_MS).toBe(10_000);
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe(LOBSTERS_USER_AGENT);
    expect(headers.Authorization).toBeUndefined();
    timeout.mockRestore();
  });

  it("encodes the user segment", () => {
    expect(lobstersUserUrl("a b")).toBe("https://lobste.rs/~a%20b.json");
  });

  it("shares one client and does not refetch a cached user", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const run = {};
    const first = getSharedLobstersClient(run, { fetch: fetchMock });
    const second = getSharedLobstersClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    await first.fetchDump("jcs");
    await first.fetchDump("jcs");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not send HTTP for an invalid user", async () => {
    const fetchMock = vi.fn();
    const client = createLobstersClient({ fetch: fetchMock });
    for (const user of [
      "",
      "   ",
      "https://evil.example/pwn",
      "jcs/stories",
      "../admin",
      "a/b",
      "name:port",
      "has space",
      "a".repeat(25),
      "~jcs",
    ]) {
      await expect(client.fetchDump(user)).rejects.toMatchObject({
        name: "LobstersClientError",
        outcome: "fail_widget",
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([404, 401, 403, 429])(
    "fails the widget on HTTP %s",
    async (status) => {
      expect(classifyLobstersHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ message: "no" }, status),
      );
      const client = createLobstersClient({ fetch: fetchMock });
      await expect(client.fetchDump("jcs")).rejects.toMatchObject({
        name: "LobstersClientError",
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
        headers: { location: "https://evil.example/u/jcs.json" },
      });
    });
    const client = createLobstersClient({ fetch: fetchMock });
    await expect(client.fetchDump("jcs")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyLobstersHttp(302)).toBe("fail_widget");
  });

  it("fails the widget when fetch throws on redirect", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("unexpected redirect");
    });
    const client = createLobstersClient({ fetch: fetchMock });
    await expect(client.fetchDump("jcs")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "lobsters redirect — fail_widget",
    });
  });

  it("fails the widget on abort timeout", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      );
    });
    const client = createLobstersClient({ fetch: fetchMock });
    await expect(client.fetchDump("jcs")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "lobsters timeout — fail_widget",
    });
  });

  it("fails the widget when content-length exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "content-length": String(LOBSTERS_MAX_BYTES + 1) },
        }),
    );
    const client = createLobstersClient({ fetch: fetchMock });
    await expect(client.fetchDump("jcs")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
    expect(LOBSTERS_MAX_BYTES).toBe(1_048_576);
  });

  it("fails the widget when the body exceeds 1 MiB", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(LOBSTERS_MAX_BYTES + 1));
        controller.close();
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const client = createLobstersClient({ fetch: fetchMock });
    await expect(client.fetchDump("jcs")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
  });

  it("fails the widget on invalid json and a user object without username", async () => {
    const badJson = vi.fn(async () => new Response("nope", { status: 200 }));
    await expect(
      createLobstersClient({ fetch: badJson }).fetchDump("jcs"),
    ).rejects.toBeInstanceOf(LobstersClientError);
    const missing = vi.fn(async () => jsonResponse({ karma: 1 }));
    await expect(
      createLobstersClient({ fetch: missing }).fetchDump("jcs"),
    ).rejects.toMatchObject({
      message: "lobsters invalid dump — fail_widget",
    });
    expect(parseLobstersDump([])).toBeNull();
    expect(parseLobstersDump({ username: "" })).toBeNull();
  });

  it("rejects urls that are not the pinned user path", () => {
    expect(() =>
      assertPinnedLobstersUrl("http://lobste.rs/u/jcs.json"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedLobstersUrl("https://evil.example/u/jcs.json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedLobstersUrl("https://lobste.rs/u/jcs.json"),
    ).toThrow(/pinned path/);
    expect(
      assertPinnedLobstersUrl("https://lobste.rs/~jcs.json").pathname,
    ).toBe("/~jcs.json");
    expect(
      assertPinnedLobstersUrl("https://lobste.rs/~jcs/stories.json").pathname,
    ).toBe("/~jcs/stories.json");
  });
});
