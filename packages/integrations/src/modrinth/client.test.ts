import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  MODRINTH_MAX_BYTES,
  MODRINTH_TIMEOUT_MS,
} from "../../../core/src/catalog/modrinth.ts";
import {
  assertModrinthActionToken,
  modrinthAuthorizationHeader,
  modrinthRequiresAuthorization,
} from "./auth.js";
import {
  modrinthProjectUrl,
  assertPinnedModrinthUrl,
  ModrinthClient,
  classifyModrinthHttp,
  createModrinthClient,
  getSharedModrinthClient,
  MODRINTH_USER_AGENT,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RAW = {
  "id": "AABB",
  "slug": "sodium",
  "title": "Sodium",
  "description": " Renderer ",
  "downloads": 9,
  "followers": 4,
  "project_type": "mod",
  "versions": [
    {
      "version_number": "0.5.0",
      "downloads": 3,
      "name": "Sodium 0.5"
    }
  ],
  "game_versions": [
    "1.21"
  ],
  "extra": true
};

const EXPECTED = {
  "title": "Sodium",
  "description": "Renderer",
  "downloads": 9,
  "followers": 4,
  "projectType": "mod",
  "versions": [
    {
      "title": "0.5.0",
      "meta": "3"
    }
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

describe("modrinth client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(MODRINTH_TIMEOUT_MS).toBe(10_000);
    expect(MODRINTH_MAX_BYTES).toBe(1_048_576);
    expect(MODRINTH_USER_AGENT).toBe("profile-bits");
    expect(modrinthRequiresAuthorization()).toBe(false);
    expect(modrinthAuthorizationHeader()).toEqual({});
    expect("Authorization" in modrinthAuthorizationHeader()).toBe(false);
    expect(() => assertModrinthActionToken(undefined)).not.toThrow();
    expect(() => assertModrinthActionToken("")).not.toThrow();
    expect(() => assertModrinthActionToken("   ")).not.toThrow();
    expect(() => new ModrinthClient({ token: "", fetch: vi.fn() })).not.toThrow();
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
    const first = getSharedModrinthClient(run, { fetch: fetchMock });
    const second = getSharedModrinthClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedModrinthClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createModrinthClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the pinned host with the profile-bits agent and caches the dump", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new ModrinthClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<ModrinthClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" sodium ");
      expect(timeout).toHaveBeenCalledTimes(1);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual(EXPECTED);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      modrinthProjectUrl("sodium"),

    ].filter((url) => url !== undefined));
    expect(urls[0]).toBe("https://api.modrinth.com/v2/project/sodium");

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
    await client.fetchDump("sodium");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget before fetch when the identity is empty or invalid", async () => {
    const fetchMock = vi.fn();
    const client = new ModrinthClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      name: "ModrinthClientError",
    });
    await expect(client.fetchDump("../evil")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails the widget on 401, 403, 404, and 429", async () => {
    for (const status of [401, 403, 404, 429]) {
      const fetchMock = router(status);
      const client = new ModrinthClient({ fetch: fetchMock });
      await expect(client.fetchDump("sodium")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(classifyModrinthHttp(status)).toBe("fail_widget");
    }
    expect(classifyModrinthHttp(200)).toBe("render");
  });

  it("fails the widget on redirect, timeout, and a body over 1 MiB", async () => {
    const redirecting = vi.fn(async () => {
      throw new Error("redirect mode is set to error");
    });
    await expect(
      new ModrinthClient({ fetch: redirecting }).fetchDump("sodium"),
    ).rejects.toThrow(/redirect — fail_widget/);

    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const timingOut = vi.fn(async () => {
      throw timeoutError;
    });
    await expect(
      new ModrinthClient({ fetch: timingOut }).fetchDump("sodium"),
    ).rejects.toThrow(/timeout — fail_widget/);

    const oversized = vi.fn(async () =>
      jsonResponse("{}", 200, { "content-length": String(1_048_577) }),
    );
    await expect(
      new ModrinthClient({ fetch: oversized }).fetchDump("sodium"),
    ).rejects.toThrow(/1 MiB/);
  });

  it("pins https, the host, and the path", () => {
    expect(() => assertPinnedModrinthUrl("https://api.modrinth.com/v2/project/sodium")).not.toThrow();
    expect(() =>
      assertPinnedModrinthUrl("http://api.modrinth.com/v2/project/sodium"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedModrinthUrl("https://evil.example/v2/project/sodium"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedModrinthUrl("https://user:pass@api.modrinth.com/v2/project/sodium"),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedModrinthUrl("https://api.modrinth.com/v2/project/sodium#x"),
    ).toThrow(/pinned url/);
    expect(() =>
      assertPinnedModrinthUrl("https://api.modrinth.com/nope"),
    ).toThrow(/pinned path|pinned query/);
  });

  it("fails the widget on invalid json", async () => {
    const fetchMock = vi.fn(async () => jsonResponse("not-json"));
    const client = new ModrinthClient({ fetch: fetchMock });
    await expect(client.fetchDump("sodium")).rejects.toThrow(
      /invalid json/,
    );
  });
});
