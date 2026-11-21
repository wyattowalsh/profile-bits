import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  RUBYGEMS_MAX_BYTES,
  RUBYGEMS_TIMEOUT_MS,
} from "../../../core/src/catalog/rubygems.ts";
import {
  assertRubygemsActionToken,
  rubygemsAuthorizationHeader,
  rubygemsRequiresAuthorization,
} from "./auth.js";
import {
  rubygemsGemUrl,
  assertPinnedRubygemsUrl,
  RubygemsClient,
  classifyRubygemsHttp,
  createRubygemsClient,
  getSharedRubygemsClient,
  RUBYGEMS_USER_AGENT,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  "name": "rails",
  "downloads": 100,
  "version": "7.1.0",
  "version_downloads": 5,
  "info": " Ruby on Rails ",
  "licenses": [
    "MIT"
  ],
  "extra": true
};

const EXPECTED = {
  "name": "rails",
  "info": "Ruby on Rails",
  "version": "7.1.0",
  "license": "MIT",
  "downloads": 100,
  "versionDownloads": 5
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

function router(status = 200, body: unknown = RAW): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    return jsonResponse(body, status);
  });
}

describe("rubygems client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(RUBYGEMS_TIMEOUT_MS).toBe(10_000);
    expect(RUBYGEMS_MAX_BYTES).toBe(1_048_576);
    expect(RUBYGEMS_USER_AGENT).toBe("profile-bits");
    expect(rubygemsRequiresAuthorization()).toBe(false);
    expect(rubygemsAuthorizationHeader()).toEqual({});
    expect("Authorization" in rubygemsAuthorizationHeader()).toBe(false);
    expect(() => assertRubygemsActionToken(undefined)).not.toThrow();
    expect(() => assertRubygemsActionToken("")).not.toThrow();
    expect(() => assertRubygemsActionToken("   ")).not.toThrow();
    expect(() => new RubygemsClient({ token: "", fetch: vi.fn() })).not.toThrow();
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
    const first = getSharedRubygemsClient(run, { fetch: fetchMock });
    const second = getSharedRubygemsClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedRubygemsClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createRubygemsClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new RubygemsClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<RubygemsClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" rails ");
      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      rubygemsGemUrl("rails"),

    ].filter((url) => url !== undefined));
    expect(urls[0]).toBe("https://rubygems.org/api/v1/gems/rails.json");

    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("rails");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new RubygemsClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "RubygemsClientError",
    });
    await expect(client.fetchDump("../evil")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new RubygemsClient({ fetch: fetchMock });
      await expect(client.fetchDump("rails")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyRubygemsHttp(status)).toBe("fail_widget");
    }
    expect(classifyRubygemsHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new RubygemsClient({ fetch: redirecting }).fetchDump("rails"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new RubygemsClient({ fetch: timingOut }).fetchDump("rails"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new RubygemsClient({ fetch: oversized }).fetchDump("rails"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() => assertPinnedRubygemsUrl("https://rubygems.org/api/v1/gems/rails.json")).not.toThrow();
    expect(() =>
      assertPinnedRubygemsUrl("http://rubygems.org/api/v1/gems/rails.json"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedRubygemsUrl("https://evil.example/api/v1/gems/rails.json"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedRubygemsUrl("https://user:pass@rubygems.org/api/v1/gems/rails.json"),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedRubygemsUrl("https://rubygems.org/api/v1/gems/rails.json#x"),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedRubygemsUrl("https://rubygems.org/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new RubygemsClient({ fetch: fetchMock });
    await expect(client.fetchDump("rails")).rejects.toThrow(
      /invalid json/,
    );
  });
});
