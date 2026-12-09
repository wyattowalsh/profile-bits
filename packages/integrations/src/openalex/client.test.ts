import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  classifyOpenalexHttp,
  OpenalexClient,
  openalexAuthorUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("openalex client (mocked HTTP)", () => {
  it("fetches when the token is missing and pins the author url", async () => {
    expect(SOURCE).toContain("redirect: OPENALEX_REDIRECT");
    expect(SOURCE).toContain("AbortSignal.timeout");
    expect(SOURCE).toContain("OPENALEX_MAX_BYTES");
    expect(SOURCE).not.toContain("Bearer");
    const fetchMock = vi.fn(async () =>
      json({
        id: "https://openalex.org/A1",
        display_name: "Ada",
        works_count: 0,
        cited_by_count: 4,
      }),
    );
    const client = new OpenalexClient({ token: "", fetch: fetchMock });
    const dump = await client.fetchDump(" A1 ");
    expect(dump.author.worksCount).toBe(0);
    expect(dump.author.citedByCount).toBe(4);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(openalexAuthorUrl("A1"));
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.redirect,
    ).toBe("error");
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.headers,
    ).not.toHaveProperty("Authorization");
    await client.fetchDump("A1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty id before fetch and for 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new OpenalexClient({ fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyOpenalexHttp(status)).toBe("fail_widget");
      const failing = new OpenalexClient({
        fetch: vi.fn(async () => json({}, status)),
      });
      await expect(failing.fetchDump("A1")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    }
    const empty = new OpenalexClient({
      fetch: vi.fn(async () => json({})),
    });
    await expect(empty.fetchDump("A1")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "openalex empty id — fail_widget",
    });
  });
});
