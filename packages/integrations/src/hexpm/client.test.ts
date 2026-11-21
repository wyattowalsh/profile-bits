import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  HEXPM_MAX_BYTES,
  HEXPM_TIMEOUT_MS,
} from "../../../core/src/catalog/hexpm.ts";
import {
  assertHexpmActionToken,
  hexpmAuthorizationHeader,
  hexpmRequiresAuthorization,
} from "./auth.js";
import {
  hexpmPackageUrl,
  assertPinnedHexpmUrl,
  HexpmClient,
  classifyHexpmHttp,
  createHexpmClient,
  getSharedHexpmClient,
  HEXPM_USER_AGENT,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  "name": "phoenix",
  "latest_stable_version": "1.7.0",
  "latest_version": "1.8.0-rc.0",
  "meta": {
    "description": " Web ",
    "licenses": [
      "MIT"
    ],
    "extra": true
  },
  "downloads": {
    "all": 50,
    "recent": 3,
    "week": 1,
    "day": 0
  },
  "releases": [
    {
      "version": "1.7.0",
      "downloads": 20
    },
    {
      "version": "1.6.0",
      "downloads": 30
    }
  ]
};

const EXPECTED = {
  "name": "phoenix",
  "description": "Web",
  "version": "1.7.0",
  "license": "MIT",
  "downloads": 50,
  "series": [
    30,
    20
  ]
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

describe("hexpm client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(HEXPM_TIMEOUT_MS).toBe(10_000);
    expect(HEXPM_MAX_BYTES).toBe(1_048_576);
    expect(HEXPM_USER_AGENT).toBe("profile-bits");
    expect(hexpmRequiresAuthorization()).toBe(false);
    expect(hexpmAuthorizationHeader()).toEqual({});
    expect("Authorization" in hexpmAuthorizationHeader()).toBe(false);
    expect(() => assertHexpmActionToken(undefined)).not.toThrow();
    expect(() => assertHexpmActionToken("")).not.toThrow();
    expect(() => assertHexpmActionToken("   ")).not.toThrow();
    expect(() => new HexpmClient({ token: "", fetch: vi.fn() })).not.toThrow();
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
    const first = getSharedHexpmClient(run, { fetch: fetchMock });
    const second = getSharedHexpmClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedHexpmClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createHexpmClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new HexpmClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<HexpmClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" phoenix ");
      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      hexpmPackageUrl("phoenix"),

    ].filter((url) => url !== undefined));
    expect(urls[0]).toBe("https://hex.pm/api/packages/phoenix");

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
    await client.fetchDump("phoenix");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new HexpmClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "HexpmClientError",
    });
    await expect(client.fetchDump("Phoenix")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new HexpmClient({ fetch: fetchMock });
      await expect(client.fetchDump("phoenix")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyHexpmHttp(status)).toBe("fail_widget");
    }
    expect(classifyHexpmHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new HexpmClient({ fetch: redirecting }).fetchDump("phoenix"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new HexpmClient({ fetch: timingOut }).fetchDump("phoenix"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new HexpmClient({ fetch: oversized }).fetchDump("phoenix"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() => assertPinnedHexpmUrl("https://hex.pm/api/packages/phoenix")).not.toThrow();
    expect(() =>
      assertPinnedHexpmUrl("http://hex.pm/api/packages/phoenix"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedHexpmUrl("https://evil.example/api/packages/phoenix"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedHexpmUrl("https://user:pass@hex.pm/api/packages/phoenix"),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedHexpmUrl("https://hex.pm/api/packages/phoenix#x"),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedHexpmUrl("https://hex.pm/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new HexpmClient({ fetch: fetchMock });
    await expect(client.fetchDump("phoenix")).rejects.toThrow(
      /invalid json/,
    );
  });
});
