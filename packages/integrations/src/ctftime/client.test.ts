import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  CtftimeClient,
  classifyCtftimeHttp,
  ctftimeUserUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("ctftime client (mocked HTTP)", () => {
  it("fetches when the token is missing and keeps rating 0", async () => {
    expect(SOURCE).toContain("redirect: CTFTIME_REDIRECT");
    expect(SOURCE).not.toContain("Bearer");
    const fetchMock = vi.fn<typeof fetch>(async () =>
      json({
        id: 7,
        nickname: "team",
        rating: 0,
        events: [{ name: "Finals", start: "2026" }],
      }),
    );
    const client = new CtftimeClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" 7 ");
    expect(dump.user).toEqual({ id: 7, nickname: "team", rating: 0 });
    expect(dump.events).toEqual([{ label: "Finals", time: "2026" }]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(ctftimeUserUrl("7"));
    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("error");
    await client.fetchDump("7");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty id before fetch and for 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new CtftimeClient({ fetch: fetchMock });
    await expect(client.fetchDump("")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyCtftimeHttp(status)).toBe("fail_widget");
      const failing = new CtftimeClient({
        fetch: vi.fn(async () => json({}, status)),
      });
      await expect(failing.fetchDump("7")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    }
    const empty = new CtftimeClient({
      fetch: vi.fn(async () => json({})),
    });
    await expect(empty.fetchDump("7")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "ctftime empty id — fail_widget",
    });
  });
});
