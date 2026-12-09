import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  classifyYoutubeHttp,
  YOUTUBE_MAX_BYTES,
  YoutubeClient,
  youtubeChannelsUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const CHANNEL = {
  items: [
    {
      id: "UCprofilebitschannel01",
      snippet: {
        title: "Bits",
        thumbnails: { default: { url: "https://i.ytimg.com/a.jpg" } },
      },
      statistics: { subscriberCount: "0", videoCount: "2" },
    },
  ],
};
const SEARCH = {
  items: [{ snippet: { publishedAt: "2026-03-15T00:00:00Z" } }],
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("youtube client (mocked HTTP)", () => {
  it("fail_jobs a missing token before fetch and does not put key on the bare url", () => {
    const fetchMock = vi.fn();
    expect(() => new YoutubeClient({ token: " ", fetch: fetchMock })).toThrow(
      /fail_job/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(youtubeChannelsUrl("UCprofilebitschannel01")).not.toContain("key=");
    expect(SOURCE).toContain("applyQueryKey");
    expect(SOURCE).toContain("redirect: YOUTUBE_REDIRECT");
    expect(SOURCE).not.toContain("Bearer");
  });

  it("GETs channels then search and keeps subscriberCount 0", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/search")) {
        return json(SEARCH);
      }
      return json(CHANNEL);
    });
    const client = new YoutubeClient({ token: "secret-key", fetch: fetchMock });
    const dump = await client.fetchDump("UCprofilebitschannel01");
    expect(dump.channel.subscriberCount).toBe(0);
    expect(dump.channel.thumbnailUrl).toBe("https://i.ytimg.com/a.jpg");
    expect(dump.uploadValues).toEqual([1]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("key=secret-key");
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.redirect,
    ).toBe("error");
    expect(
      (fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.headers,
    ).not.toHaveProperty("Authorization");
    await client.fetchDump("UCprofilebitschannel01");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("cancels an oversized streamed response", async () => {
    const cancel = vi.fn();
    const longBody = new YoutubeClient({
      token: "fixture-key",
      fetch: vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new Uint8Array(YOUTUBE_MAX_BYTES + 1));
              },
              cancel,
            }),
          ),
      ),
    });
    await expect(
      longBody.fetchDump("UCprofilebitschannel01"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("1 MiB"),
    });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("fails the widget for an empty channel before fetch and for 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new YoutubeClient({ token: "secret-key", fetch: fetchMock });
    await expect(client.fetchDump("")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyYoutubeHttp(status)).toBe("fail_widget");
      const failing = new YoutubeClient({
        token: "secret-key",
        fetch: vi.fn(async () => json({ items: [] }, status)),
      });
      await expect(
        failing.fetchDump("UCprofilebitschannel01"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
  });
});
