import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  LAUNCHPAD_MAX_BYTES,
  LAUNCHPAD_TIMEOUT_MS,
} from "../../../core/src/catalog/launchpad.ts";
import {
  assertLaunchpadActionToken,
  launchpadAuthorizationHeader,
  launchpadRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedLaunchpadUrl,
  classifyLaunchpadHttp,
  createLaunchpadClient,
  getSharedLaunchpadClient,
  LaunchpadClient,
  launchpadPersonUrl,
  launchpadPpasUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const PERSON = {
  name: "sabdfl",
  display_name: "Mark Shuttleworth",
  karma: 0,
  extra: true,
};

const PPAS = {
  total_size: 1,
  entries: [
    { name: "ppa", displayname: "Ubuntu", description: "builds", extra: true },
  ],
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

function router(person: unknown = PERSON, ppas: unknown = PPAS) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.endsWith("/ppas")) {
      return jsonResponse(ppas);
    }
    return jsonResponse(person);
  });
}

describe("launchpad client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(LAUNCHPAD_TIMEOUT_MS).toBe(10_000);
    expect(LAUNCHPAD_MAX_BYTES).toBe(1_048_576);
    expect(launchpadRequiresAuthorization()).toBe(false);
    expect(launchpadAuthorizationHeader()).toEqual({});
    expect(() => assertLaunchpadActionToken("")).not.toThrow();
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
    const first = getSharedLaunchpadClient(run, { fetch: fetchMock });
    expect(getSharedLaunchpadClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createLaunchpadClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the person and the PPA collection", async () => {
    const fetchMock = router();
    const client = new LaunchpadClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" ~Sabdfl ");
    expect(dump).toEqual({
      person: { name: "sabdfl", displayName: "Mark Shuttleworth", karma: 0 },
      ppas: [{ name: "ppa", displayName: "Ubuntu", description: "builds" }],
    });
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      launchpadPersonUrl("sabdfl"),
      launchpadPpasUrl("sabdfl"),
    ]);
    expect(launchpadPersonUrl("sabdfl")).toBe(
      "https://api.launchpad.net/1.0/~sabdfl",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Accept).toBe(
      "application/json",
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("sabdfl");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps an empty PPA list and omits a missing karma", async () => {
    const fetchMock = router({ name: "sabdfl", karma: null }, { entries: [] });
    const client = new LaunchpadClient({ fetch: fetchMock });
    const dump = await client.fetchDump("sabdfl");
    expect(dump.person).toEqual({ name: "sabdfl" });
    expect(dump.person.karma).toBeUndefined();
    expect(dump.ppas).toEqual([]);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new LaunchpadClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      message: "launchpad empty user — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      message: "launchpad invalid user — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyLaunchpadHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new LaunchpadClient({
        fetch: vi.fn(async () => jsonResponse({}, status)),
      });
      await expect(client.fetchDump("sabdfl")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("fails the widget when the person is empty or ppas fail", async () => {
    const empty = new LaunchpadClient({
      fetch: router({ name: "  " }),
    });
    await expect(empty.fetchDump("sabdfl")).rejects.toMatchObject({
      message: "launchpad empty user — fail_widget",
    });
    const failed = new LaunchpadClient({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (requestUrl(input).endsWith("/ppas")) {
          return jsonResponse({}, 404);
        }
        return jsonResponse(PERSON);
      }),
    });
    await expect(failed.fetchDump("sabdfl")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
    });
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    const oversized = new LaunchpadClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(LAUNCHPAD_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("sabdfl")).rejects.toThrow(/1 MiB/);
    const redirected = new LaunchpadClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("sabdfl")).rejects.toMatchObject({
      message: "launchpad redirect — fail_widget",
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/~sabdfl" },
        }),
    );
    const client = new LaunchpadClient({ fetch: fetchMock });
    await expect(client.fetchDump("sabdfl")).rejects.toMatchObject({
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https://api.launchpad.net", () => {
    expect(() =>
      assertPinnedLaunchpadUrl("http://api.launchpad.net/1.0/~sabdfl"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedLaunchpadUrl("https://evil.example/1.0/~sabdfl"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedLaunchpadUrl(
        "https://api.launchpad.net/1.0/~sabdfl?ws.op=get",
      ),
    ).toThrow(/pinned query/);
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
