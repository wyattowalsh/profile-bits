import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  DBLP_MAX_BYTES,
  DBLP_TIMEOUT_MS,
} from "../../../core/src/catalog/dblp.ts";
import {
  assertDblpActionToken,
  dblpAuthorizationHeader,
  dblpRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedDblpUrl,
  classifyDblpHttp,
  createDblpClient,
  DblpClient,
  dblpAuthorUrl,
  dblpPublUrl,
  getSharedDblpClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);
const PID = "h/Hopcroft:John_E";

const AUTHOR = {
  result: {
    hits: {
      "@total": "1",
      hit: {
        info: {
          author: "John E. Hopcroft",
          url: "https://dblp.org/pid/h/Hopcroft:John_E",
          extra: true,
        },
      },
    },
  },
};

const PUBS = {
  result: {
    hits: {
      "@total": "1",
      hit: [
        {
          info: {
            title: "Algorithm 447.",
            venue: "STOC",
            year: "1971",
            extra: true,
          },
        },
      ],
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

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  return input.url;
}

function router(author: unknown = AUTHOR, pubs: unknown = PUBS) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/search/publ/api")) {
      return jsonResponse(pubs);
    }
    return jsonResponse(author);
  });
}

describe("dblp client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(DBLP_TIMEOUT_MS).toBe(10_000);
    expect(DBLP_MAX_BYTES).toBe(1_048_576);
    expect(dblpRequiresAuthorization()).toBe(false);
    expect(dblpAuthorizationHeader()).toEqual({});
    expect(() => assertDblpActionToken("")).not.toThrow();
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
    const first = getSharedDblpClient(run, { fetch: fetchMock });
    expect(getSharedDblpClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createDblpClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs author search then publication search with format=json", async () => {
    const fetchMock = router();
    const client = new DblpClient({ token: "secret-token", fetch: fetchMock });
    const dump = await client.fetchDump(` ${PID} `);
    expect(dump).toEqual({
      author: {
        name: "John E. Hopcroft",
        url: "https://dblp.org/pid/h/Hopcroft:John_E",
      },
      publications: [{ title: "Algorithm 447.", venue: "STOC", year: "1971" }],
    });
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([dblpAuthorUrl(PID), dblpPublUrl(PID)]);
    expect(urls[0]).toContain("https://dblp.org/search/author/api?");
    expect(urls[0]).toContain("format=json");
    expect(urls[1]).toContain("https://dblp.org/search/publ/api?");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Accept).toBe(
      "application/json",
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump(PID);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps an empty publication list", async () => {
    const fetchMock = router(AUTHOR, { result: { hits: { "@total": "0" } } });
    const client = new DblpClient({ fetch: fetchMock });
    const dump = await client.fetchDump(PID);
    expect(dump.publications).toEqual([]);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new DblpClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      message: "dblp empty id — fail_widget",
    });
    await expect(
      client.fetchDump("https://dblp.org/pid/x"),
    ).rejects.toMatchObject({
      message: "dblp invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyDblpHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const client = new DblpClient({
        fetch: vi.fn(async () => jsonResponse({}, status)),
      });
      await expect(client.fetchDump(PID)).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    },
  );

  it("fails the widget when author search is empty or publications fail", async () => {
    const empty = new DblpClient({
      fetch: router({ result: { hits: { "@total": "0" } } }),
    });
    await expect(empty.fetchDump(PID)).rejects.toMatchObject({
      message: "dblp empty id — fail_widget",
    });
    const failed = new DblpClient({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (requestUrl(input).includes("/search/publ/")) {
          return jsonResponse({}, 404);
        }
        return jsonResponse(AUTHOR);
      }),
    });
    await expect(failed.fetchDump(PID)).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 404,
    });
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    const oversized = new DblpClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(DBLP_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump(PID)).rejects.toThrow(/1 MiB/);
    const redirected = new DblpClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump(PID)).rejects.toMatchObject({
      message: "dblp redirect — fail_widget",
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/search/author/api" },
        }),
    );
    const client = new DblpClient({ fetch: fetchMock });
    await expect(client.fetchDump(PID)).rejects.toMatchObject({ status: 302 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https://dblp.org search paths", () => {
    expect(() =>
      assertPinnedDblpUrl("http://dblp.org/search/author/api?q=a&format=json"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedDblpUrl(
        "https://evil.example/search/author/api?q=a&format=json",
      ),
    ).toThrow(/pinned host/);
    expect(() => assertPinnedDblpUrl(dblpAuthorUrl(PID))).not.toThrow();
    expect(() => assertPinnedDblpUrl(dblpPublUrl(PID))).not.toThrow();
    expect(() =>
      assertNotRestLanguages("https://api.github.com/repos/a/b/languages"),
    ).toThrow(/REST \/languages/);
  });
});
