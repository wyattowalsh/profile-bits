import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  AtcoderClient,
  atcoderHistoryUrl,
  classifyAtcoderHttp,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("atcoder client (mocked HTTP)", () => {
  it("fetches history when the token is missing and keeps NewRating 0", async () => {
    expect(SOURCE).toContain("redirect: ATCODER_REDIRECT");
    expect(SOURCE).not.toContain("Bearer");
    const fetchMock = vi.fn(async () =>
      json([{ ContestName: "ABC", NewRating: 0 }]),
    );
    const client = new AtcoderClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" tourist ");
    expect(dump.user).toBe("tourist");
    expect(dump.history).toEqual([{ contestName: "ABC", newRating: 0 }]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      atcoderHistoryUrl("tourist"),
    );
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.redirect,
    ).toBe("error");
    await client.fetchDump("tourist");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty user before fetch and for 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new AtcoderClient({ fetch: fetchMock });
    await expect(client.fetchDump("")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyAtcoderHttp(status)).toBe("fail_widget");
      const failing = new AtcoderClient({
        fetch: vi.fn(async () => json([], status)),
      });
      await expect(failing.fetchDump("tourist")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    }
  });
});
