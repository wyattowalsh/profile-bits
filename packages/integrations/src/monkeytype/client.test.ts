import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { MONKEYTYPE_MAX_BYTES } from "../../../core/src/catalog/monkeytype.ts";
import {
  assertMonkeytypeActionToken,
  monkeytypeRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedMonkeytypeUrl,
  classifyMonkeytypeHttp,
  createMonkeytypeClient,
  getSharedMonkeytypeClient,
  MonkeytypeClient,
  monkeytypeProfileUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const PROFILE = {
  data: {
    name: "typer",
    typingStats: { completedTests: 8 },
    xp: 0,
    personalBests: { time: { "60": [{ wpm: 100, timestamp: 1 }] } },
  },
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

describe("monkeytype client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(monkeytypeRequiresAuthorization()).toBe(false);
    expect(() => assertMonkeytypeActionToken("")).not.toThrow();
    expect(
      () => new MonkeytypeClient({ token: undefined, fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client and GETs the profile", async () => {
    const run = {};
    const fetchMock = vi.fn(async () => jsonResponse(PROFILE));
    const first = getSharedMonkeytypeClient(run, { fetch: fetchMock });
    expect(getSharedMonkeytypeClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createMonkeytypeClient({ fetch: fetchMock })).not.toBe(first);
    const client = new MonkeytypeClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" typer ");
    expect(dump.profile).toEqual({ name: "typer", completedTests: 8, xp: 0 });
    expect(dump.pbs).toEqual([{ wpm: 100, timestamp: 1 }]);
    expect(requestUrl(fetchMock.mock.calls[0]?.[0] as string)).toBe(
      monkeytypeProfileUrl("typer"),
    );
    expect(monkeytypeProfileUrl("typer")).toBe(
      "https://api.monkeytype.com/users/typer/profile",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe("profile-bits");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("typer");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    await expect(
      new MonkeytypeClient({ fetch: fetchMock }).fetchDump("   "),
    ).rejects.toMatchObject({ message: "monkeytype empty user — fail_widget" });
    await expect(
      new MonkeytypeClient({ fetch: fetchMock }).fetchDump(
        "https://evil.example",
      ),
    ).rejects.toMatchObject({
      message: "monkeytype invalid user — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyMonkeytypeHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new MonkeytypeClient({ fetch: fetchMock }).fetchDump("typer"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    },
  );

  it("maps an empty profile, invalid json, oversize, redirect, and 302", async () => {
    await expect(
      new MonkeytypeClient({
        fetch: vi.fn(async () => jsonResponse({ data: {} })),
      }).fetchDump("typer"),
    ).rejects.toMatchObject({ message: "monkeytype empty user — fail_widget" });
    await expect(
      new MonkeytypeClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("typer"),
    ).rejects.toThrow(/invalid json/);
    await expect(
      new MonkeytypeClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(MONKEYTYPE_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("typer"),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new MonkeytypeClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("typer"),
    ).rejects.toMatchObject({ message: "monkeytype redirect — fail_widget" });
    const redirected = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example" },
        }),
    );
    await expect(
      new MonkeytypeClient({ fetch: redirected }).fetchDump("typer"),
    ).rejects.toMatchObject({ status: 302 });
    expect(redirected).toHaveBeenCalledTimes(1);
  });

  it("pins https api.monkeytype.com and refuses REST /languages", () => {
    expect(() =>
      assertPinnedMonkeytypeUrl("http://api.monkeytype.com/users/a/profile"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedMonkeytypeUrl("https://monkeytype.com/users/a/profile"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedMonkeytypeUrl("https://api.monkeytype.com/users/a"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
