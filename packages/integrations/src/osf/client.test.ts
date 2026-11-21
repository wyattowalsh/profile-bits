import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  OSF_MAX_BYTES,
  OSF_TIMEOUT_MS,
} from "../../../core/src/catalog/osf.ts";
import {
  assertOsfActionToken,
  osfAuthorizationHeader,
  osfRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedOsfUrl,
  classifyOsfHttp,
  createOsfClient,
  getSharedOsfClient,
  OsfClient,
  osfNodesUrl,
  osfUserUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const USER = {
  data: {
    id: "abcde",
    type: "users",
    attributes: { full_name: "Ada Lovelace", extra: true },
  },
};

const NODES = {
  data: [
    {
      id: "node1",
      attributes: { title: "A project", category: "project", extra: true },
    },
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

function router(user: unknown = USER, nodes: unknown = NODES) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/nodes/")) {
      return jsonResponse(nodes);
    }
    return jsonResponse(user);
  });
}

describe("osf client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(OSF_TIMEOUT_MS).toBe(10_000);
    expect(OSF_MAX_BYTES).toBe(1_048_576);
    expect(osfRequiresAuthorization()).toBe(false);
    expect(osfAuthorizationHeader()).toEqual({});
    expect(() => assertOsfActionToken("")).not.toThrow();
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
    const first = getSharedOsfClient(run, { fetch: fetchMock });
    expect(getSharedOsfClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createOsfClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the user and the nodes collection", async () => {
    const fetchMock = router();
    const client = new OsfClient({ token: "secret-token", fetch: fetchMock });
    const dump = await client.fetchDump(" ABCDE ");
    expect(dump).toEqual({
      user: { id: "abcde", fullName: "Ada Lovelace" },
      nodes: [{ title: "A project", category: "project" }],
    });
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      osfUserUrl("abcde"),
      osfNodesUrl("abcde"),
    ]);
    expect(osfUserUrl("abcde")).toBe("https://api.osf.io/v2/users/abcde/");
    expect(osfNodesUrl("abcde")).toContain(
      "https://api.osf.io/v2/users/abcde/nodes/",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Accept).toBe(
      "application/json",
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("abcde");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps an empty node list and omits a missing name", async () => {
    const fetchMock = router(
      { data: { id: "abcde", attributes: {} } },
      { data: [] },
    );
    const client = new OsfClient({ fetch: fetchMock });
    const dump = await client.fetchDump("abcde");
    expect(dump.user).toEqual({ id: "abcde" });
    expect(dump.user.fullName).toBeUndefined();
    expect(dump.nodes).toEqual([]);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new OsfClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      message: "osf empty id — fail_widget",
    });
    await expect(client.fetchDump("nope")).rejects.toMatchObject({
      message: "osf invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyOsfHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new OsfClient({
        fetch: vi.fn(async () => jsonResponse({}, status)),
      });
      await expect(client.fetchDump("abcde")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("fails the widget when the user is empty or nodes fail", async () => {
    const empty = new OsfClient({
      fetch: router({ data: { attributes: { full_name: "Ada" } } }),
    });
    await expect(empty.fetchDump("abcde")).rejects.toMatchObject({
      message: "osf empty id — fail_widget",
    });
    const failed = new OsfClient({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (requestUrl(input).includes("/nodes/")) {
          return jsonResponse({}, 404);
        }
        return jsonResponse(USER);
      }),
    });
    await expect(failed.fetchDump("abcde")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
    });
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    const oversized = new OsfClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(OSF_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("abcde")).rejects.toThrow(/1 MiB/);
    const redirected = new OsfClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("abcde")).rejects.toMatchObject({
      message: "osf redirect — fail_widget",
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/v2/users/abcde/" },
        }),
    );
    const client = new OsfClient({ fetch: fetchMock });
    await expect(client.fetchDump("abcde")).rejects.toMatchObject({
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https://api.osf.io", () => {
    expect(() =>
      assertPinnedOsfUrl("http://api.osf.io/v2/users/abcde/"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedOsfUrl("https://evil.example/v2/users/abcde/"),
    ).toThrow(/pinned host/);
    expect(() => assertPinnedOsfUrl(osfUserUrl("abcde"))).not.toThrow();
    expect(() => assertPinnedOsfUrl(osfNodesUrl("abcde"))).not.toThrow();
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
