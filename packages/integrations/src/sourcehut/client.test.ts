import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  SOURCEHUT_MAX_BYTES,
  SOURCEHUT_TIMEOUT_MS,
} from "../../../core/src/catalog/sourcehut.ts";
import {
  assertSourcehutActionToken,
  sourcehutAuthorizationHeader,
  sourcehutRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedSourcehutUrl,
  classifySourcehutHttp,
  createSourcehutClient,
  getSharedSourcehutClient,
  SOURCEHUT_QUERY,
  SourcehutClient,
  sourcehutCacheKey,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const USER = {
  data: {
    user: {
      canonicalName: "~sircmpwn",
      username: "sircmpwn",
      location: "NH",
      bio: null,
      repositories: {
        results: [
          {
            name: "sr.ht",
            description: "hub",
            visibility: "PUBLIC",
            extra: true,
          },
        ],
      },
      extra: true,
    },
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

describe("sourcehut client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(SOURCEHUT_TIMEOUT_MS).toBe(10_000);
    expect(SOURCEHUT_MAX_BYTES).toBe(1_048_576);
    expect(sourcehutRequiresAuthorization()).toBe(false);
    expect(sourcehutAuthorizationHeader()).toEqual({});
    expect(() => assertSourcehutActionToken(undefined)).not.toThrow();
    expect(() => assertSourcehutActionToken("")).not.toThrow();
    expect(
      () => new SourcehutClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).toContain("JSON.stringify({ query, variables })");
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run and caches on query plus variables", () => {
    const run = {};
    const fetchMock = vi.fn(async () => jsonResponse(USER));
    const first = getSharedSourcehutClient(run, { fetch: fetchMock });
    const second = getSharedSourcehutClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(createSourcehutClient({ fetch: fetchMock })).not.toBe(first);
    const key = sourcehutCacheKey(SOURCEHUT_QUERY, { username: "sircmpwn" });
    expect(key).not.toBe("POST /graphql");
    expect(JSON.parse(key)).toMatchObject({
      variables: { username: "sircmpwn" },
    });
  });

  it("POSTs GraphQL to meta.sr.ht and does not send the token", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(USER));
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new SourcehutClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<SourcehutClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" ~SirCmpwn ");
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump).toEqual({
      user: {
        username: "sircmpwn",
        canonicalName: "~sircmpwn",
        location: "NH",
      },
      repositories: [
        { name: "sr.ht", description: "hub", visibility: "PUBLIC" },
      ],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://meta.sr.ht/query",
    );
    const body = JSON.parse(String(init.body)) as {
      query: string;
      variables: { username: string };
    };
    expect(body.query).toBe(SOURCEHUT_QUERY);
    expect(body.variables).toEqual({ username: "sircmpwn" });
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("sircmpwn");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new SourcehutClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "sourcehut empty user — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "sourcehut invalid user — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifySourcehutHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new SourcehutClient({
        fetch: vi.fn(async () => jsonResponse({ errors: [] }, status)),
      });
      await expect(client.fetchDump("sircmpwn")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("maps a null user and invalid json to fail_widget", async () => {
    const empty = new SourcehutClient({
      fetch: vi.fn(async () => jsonResponse({ data: { user: null } })),
    });
    await expect(empty.fetchDump("sircmpwn")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "sourcehut empty user — fail_widget",
    });
    const invalid = new SourcehutClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("sircmpwn")).rejects.toThrow(/invalid json/);
  });

  it("omits repositories when the user object does not include them", async () => {
    const client = new SourcehutClient({
      fetch: vi.fn(async () =>
        jsonResponse({
          data: { user: { username: "sircmpwn", canonicalName: "~sircmpwn" } },
        }),
      ),
    });
    const dump = await client.fetchDump("sircmpwn");
    expect(dump.repositories).toBeUndefined();
    expect(dump.user).toEqual({
      username: "sircmpwn",
      canonicalName: "~sircmpwn",
    });
  });

  it("rejects a body over 1 MiB, a redirect, and a timeout", async () => {
    const oversized = new SourcehutClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(SOURCEHUT_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("sircmpwn")).rejects.toThrow(/1 MiB/);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(SOURCEHUT_MAX_BYTES + 1));
        controller.close();
      },
    });
    const longBody = new SourcehutClient({
      fetch: vi.fn(async () => new Response(stream, { status: 200 })),
    });
    await expect(longBody.fetchDump("sircmpwn")).rejects.toThrow(/1 MiB/);
    const redirected = new SourcehutClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("sircmpwn")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "sourcehut redirect — fail_widget",
    });
    const timeout = new SourcehutClient({
      fetch: vi.fn(async () => {
        throw new DOMException(
          "The operation was aborted due to timeout",
          "TimeoutError",
        );
      }),
    });
    await expect(timeout.fetchDump("sircmpwn")).rejects.toMatchObject({
      message: "sourcehut timeout — fail_widget",
    });
  });

  it("fails the widget on a 302 and does not follow it", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/query" },
        }),
    );
    const client = new SourcehutClient({ fetch: fetchMock });
    await expect(client.fetchDump("sircmpwn")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https://meta.sr.ht/query", () => {
    expect(() => assertPinnedSourcehutUrl("http://meta.sr.ht/query")).toThrow(
      /https only/,
    );
    expect(() =>
      assertPinnedSourcehutUrl("https://user:pass@meta.sr.ht/query"),
    ).toThrow(/userinfo/);
    expect(() => assertPinnedSourcehutUrl("https://git.sr.ht/query")).toThrow(
      /pinned host/,
    );
    expect(() =>
      assertPinnedSourcehutUrl("https://meta.sr.ht/query?user=sircmpwn"),
    ).toThrow(/pinned url/);
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
