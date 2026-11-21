import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  SEMANTICSCHOLAR_FIELDS,
  SEMANTICSCHOLAR_MAX_BYTES,
  SEMANTICSCHOLAR_TIMEOUT_MS,
} from "../../../core/src/catalog/semanticscholar.ts";
import {
  assertSemanticscholarActionToken,
  semanticscholarAuthorizationHeader,
  semanticscholarRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedSemanticscholarUrl,
  classifySemanticscholarHttp,
  createSemanticscholarClient,
  getSharedSemanticscholarClient,
  SemanticscholarClient,
  semanticscholarAuthorUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const AUTHOR = {
  authorId: "1741101",
  name: "Oren Etzioni",
  affiliations: ["Allen Institute for AI"],
  paperCount: 10,
  citationCount: 0,
  hIndex: 5,
  papers: [
    {
      paperId: "p1",
      title: "A paper",
      year: 2020,
      citationCount: 3,
      extra: true,
    },
  ],
  extra: true,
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

describe("semanticscholar client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(SEMANTICSCHOLAR_TIMEOUT_MS).toBe(10_000);
    expect(SEMANTICSCHOLAR_MAX_BYTES).toBe(1_048_576);
    expect(semanticscholarRequiresAuthorization()).toBe(false);
    expect(semanticscholarAuthorizationHeader()).toEqual({});
    expect(() => assertSemanticscholarActionToken("")).not.toThrow();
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
    const fetchMock = vi.fn(async () => jsonResponse(AUTHOR));
    const first = getSharedSemanticscholarClient(run, { fetch: fetchMock });
    expect(getSharedSemanticscholarClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createSemanticscholarClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the author on the pinned path with fields", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(AUTHOR));
    const client = new SemanticscholarClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" 1741101 ");
    expect(dump.author).toEqual({
      authorId: "1741101",
      name: "Oren Etzioni",
      affiliations: ["Allen Institute for AI"],
      paperCount: 10,
      citationCount: 0,
      hIndex: 5,
    });
    expect(dump.papers).toEqual([
      { title: "A paper", year: 2020, citationCount: 3 },
    ]);
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toBe(semanticscholarAuthorUrl("1741101"));
    expect(
      url.startsWith(
        "https://api.semanticscholar.org/graph/v1/author/1741101?",
      ),
    ).toBe(true);
    expect(new URL(url).searchParams.get("fields")).toBe(
      SEMANTICSCHOLAR_FIELDS,
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Accept).toBe(
      "application/json",
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("1741101");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("omits counts and papers that the author resource leaves out", async () => {
    const client = new SemanticscholarClient({
      fetch: vi.fn(async () =>
        jsonResponse({ authorId: "1741101", name: "Oren Etzioni" }),
      ),
    });
    const dump = await client.fetchDump("1741101");
    expect(dump.author.citationCount).toBeUndefined();
    expect(dump.author.paperCount).toBeUndefined();
    expect(dump.papers).toBeUndefined();
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new SemanticscholarClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      message: "semanticscholar empty id — fail_widget",
    });
    await expect(client.fetchDump("a/b")).rejects.toMatchObject({
      message: "semanticscholar invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifySemanticscholarHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new SemanticscholarClient({
        fetch: vi.fn(async () => jsonResponse({}, status)),
      });
      await expect(client.fetchDump("1741101")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("maps a body without authorId and invalid json to fail_widget", async () => {
    const empty = new SemanticscholarClient({
      fetch: vi.fn(async () => jsonResponse({ name: "Nobody" })),
    });
    await expect(empty.fetchDump("1741101")).rejects.toMatchObject({
      message: "semanticscholar empty id — fail_widget",
    });
    const invalid = new SemanticscholarClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("1741101")).rejects.toThrow(/invalid json/);
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    const oversized = new SemanticscholarClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(SEMANTICSCHOLAR_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("1741101")).rejects.toThrow(/1 MiB/);
    const redirected = new SemanticscholarClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("1741101")).rejects.toMatchObject({
      message: "semanticscholar redirect — fail_widget",
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/author/1" },
        }),
    );
    const client = new SemanticscholarClient({ fetch: fetchMock });
    await expect(client.fetchDump("1741101")).rejects.toMatchObject({
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins the author host and the fields query", () => {
    expect(() =>
      assertPinnedSemanticscholarUrl(
        "http://api.semanticscholar.org/graph/v1/author/1741101?fields=name",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedSemanticscholarUrl(
        "https://evil.example/graph/v1/author/1741101?fields=name",
      ),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedSemanticscholarUrl(semanticscholarAuthorUrl("1741101")),
    ).not.toThrow();
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
