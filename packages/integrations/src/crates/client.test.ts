import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  CRATES_MAX_BYTES,
  CRATES_TIMEOUT_MS,
} from "../../../core/src/catalog/crates.ts";
import {
  cratesAuthorizationHeader,
  cratesRequiresAuthorization,
} from "./auth.js";
import {
  assertPinnedCratesUrl,
  CRATES_USER_AGENT,
  CratesClientError,
  classifyCratesHttp,
  cratesCrateUrl,
  createCratesClient,
  getSharedCratesClient,
} from "./client.js";
import { parseCratesDump } from "./payload.js";

const SAMPLE = {
  crate: {
    name: "serde",
    downloads: 200,
    recent_downloads: 40,
    newest_version: "1.0.1",
    description: "Serialization framework",
  },
  versions: [
    { num: "1.0.1", downloads: 20 },
    { num: "1.0.0", downloads: 0 },
  ],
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

describe("crates client", () => {
  it("keeps auth none and omits Authorization", () => {
    expect(cratesRequiresAuthorization()).toBe(false);
    expect(cratesAuthorizationHeader()).toEqual({});
    expect("Authorization" in cratesAuthorizationHeader()).toBe(false);
  });

  it("GETs the pinned crate URL with User-Agent profile-bits", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const client = createCratesClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" serde ");
    expect(dump).toEqual(SAMPLE);
    expect(parseCratesDump(dump)).toBe(dump);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://crates.io/api/v1/crates/serde");
    expect(url).toBe(cratesCrateUrl("serde"));
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(CRATES_TIMEOUT_MS);
    expect(CRATES_TIMEOUT_MS).toBe(10_000);
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe("profile-bits");
    expect(CRATES_USER_AGENT).toBe("profile-bits");
    expect(headers.Authorization).toBeUndefined();
    timeout.mockRestore();
  });

  it("shares one client and does not refetch a cached crate", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(SAMPLE));
    const run = {};
    const first = getSharedCratesClient(run, { fetch: fetchMock });
    const second = getSharedCratesClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    await first.fetchDump("serde");
    await first.fetchDump("serde");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not send HTTP for an invalid package", async () => {
    const fetchMock = vi.fn();
    const client = createCratesClient({ fetch: fetchMock });
    for (const crateName of [
      "",
      "   ",
      "https://evil.example/pwn",
      "serde/serde",
      "../admin",
      "a/b",
      "name:port",
      "has space",
    ]) {
      await expect(client.fetchDump(crateName)).rejects.toMatchObject({
        name: "CratesClientError",
        outcome: "fail_widget",
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([404, 401, 403, 429])(
    "fails the widget on HTTP %s",
    async (status) => {
      expect(classifyCratesHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ message: "no" }, status),
      );
      const client = createCratesClient({ fetch: fetchMock });
      await expect(client.fetchDump("serde")).rejects.toMatchObject({
        name: "CratesClientError",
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
        headers: { location: "https://evil.example/api/v1/crates/serde" },
      });
    });
    const client = createCratesClient({ fetch: fetchMock });
    await expect(client.fetchDump("serde")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyCratesHttp(302)).toBe("fail_widget");
  });

  it("fails the widget when fetch throws on redirect", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("unexpected redirect");
    });
    const client = createCratesClient({ fetch: fetchMock });
    await expect(client.fetchDump("serde")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "crates redirect — fail_widget",
    });
  });

  it("fails the widget on abort timeout", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException(
        "The operation was aborted due to timeout",
        "TimeoutError",
      );
    });
    const client = createCratesClient({ fetch: fetchMock });
    await expect(client.fetchDump("serde")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "crates timeout — fail_widget",
    });
  });

  it("fails the widget when content-length exceeds 1 MiB", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "content-length": String(CRATES_MAX_BYTES + 1) },
        }),
    );
    const client = createCratesClient({ fetch: fetchMock });
    await expect(client.fetchDump("serde")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
    expect(CRATES_MAX_BYTES).toBe(1_048_576);
  });

  it("fails the widget when the body exceeds 1 MiB", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(CRATES_MAX_BYTES + 1));
        controller.close();
      },
    });
    const fetchMock = vi.fn(async () => new Response(stream, { status: 200 }));
    const client = createCratesClient({ fetch: fetchMock });
    await expect(client.fetchDump("serde")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "body exceeds 1 MiB — fail_widget",
    });
  });

  it("fails the widget on invalid json and a body without a crate name", async () => {
    const badJson = vi.fn(async () => new Response("nope", { status: 200 }));
    await expect(
      createCratesClient({ fetch: badJson }).fetchDump("serde"),
    ).rejects.toBeInstanceOf(CratesClientError);
    const missing = vi.fn(async () => jsonResponse({ user: "serde" }));
    await expect(
      createCratesClient({ fetch: missing }).fetchDump("serde"),
    ).rejects.toMatchObject({ message: "crates invalid dump — fail_widget" });
    expect(parseCratesDump([])).toBeNull();
    expect(parseCratesDump({ crate: { name: "" } })).toBeNull();
    expect(parseCratesDump({ user: "serde" })).toBeNull();
  });

  it("rejects urls that are not the pinned crates path", () => {
    expect(() =>
      assertPinnedCratesUrl("http://crates.io/api/v1/crates/serde"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedCratesUrl("https://evil.example/api/v1/crates/serde"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedCratesUrl("https://crates.io/api/v1/crates/serde/downloads"),
    ).toThrow(/pinned path/);
    expect(
      assertPinnedCratesUrl("https://crates.io/api/v1/crates/serde").pathname,
    ).toBe("/api/v1/crates/serde");
  });
});
