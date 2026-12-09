import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  classifyStackexchangeHttp,
  STACKEXCHANGE_MAX_BYTES,
  StackexchangeClient,
  stackUserUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const USER = { items: [{ user_id: 1, display_name: "Jeff", reputation: 0 }] };
const ANSWERS = { items: [{ title: "How", score: 0 }] };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("stackexchange client (mocked HTTP)", () => {
  it("fail_jobs a missing token before fetch and pins stackoverflow", () => {
    const fetchMock = vi.fn();
    expect(
      () => new StackexchangeClient({ token: "", fetch: fetchMock }),
    ).toThrow(/fail_job/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(stackUserUrl("1")).toContain("site=stackoverflow");
    expect(stackUserUrl("1")).not.toContain("key=");
    expect(SOURCE).toContain("applyQueryKey");
    expect(SOURCE).toContain("redirect: STACKEXCHANGE_REDIRECT");
    expect(SOURCE).not.toContain("Bearer");
  });

  it("applies key at send time and keeps reputation 0", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/answers")) {
        return json(ANSWERS);
      }
      return json(USER);
    });
    const client = new StackexchangeClient({
      token: "secret-key",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" 1 ");
    expect(dump.user.reputation).toBe(0);
    expect(dump.answers).toEqual([{ title: "How", score: 0 }]);
    const sent = String(fetchMock.mock.calls[0]?.[0]);
    expect(sent).toContain("key=secret-key");
    expect(sent).toContain("site=stackoverflow");
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.redirect,
    ).toBe("error");
    await client.fetchDump("1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("cancels an oversized streamed response", async () => {
    const cancel = vi.fn();
    const longBody = new StackexchangeClient({
      token: "fixture-key",
      fetch: vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(STACKEXCHANGE_MAX_BYTES + 1));
              },
              cancel,
            }),
          ),
      ),
    });
    await expect(longBody.fetchDump("1")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("1 MiB"),
    });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("fails the widget for an empty id before fetch and for 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new StackexchangeClient({
      token: "secret-key",
      fetch: fetchMock,
    });
    await expect(client.fetchDump("")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyStackexchangeHttp(status)).toBe("fail_widget");
      const failing = new StackexchangeClient({
        token: "secret-key",
        fetch: vi.fn(async () => json({ items: [] }, status)),
      });
      await expect(failing.fetchDump("1")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    }
    const empty = new StackexchangeClient({
      token: "secret-key",
      fetch: vi.fn(async () => json({ items: [] })),
    });
    await expect(empty.fetchDump("1")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "stackexchange empty id — fail_widget",
    });
  });
});
