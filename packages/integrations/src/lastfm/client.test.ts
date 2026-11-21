import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { LASTFM_MAX_BYTES } from "../../../core/src/catalog/lastfm.ts";
import {
  classifyLastfmHttp,
  createLastfmClient,
  LastfmClient,
  lastfmMethodUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const RECENT = {
  recenttracks: {
    track: [{ name: "Song", playcount: "0" }],
    "@attr": { user: "rj", total: "4" },
  },
};
const ARTISTS = {
  topartists: { artist: [{ name: "Radiohead", playcount: "0" }] },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("lastfm client (mocked HTTP)", () => {
  it("fail_jobs a missing token before fetch and never sends Bearer", () => {
    const fetchMock = vi.fn();
    expect(() => new LastfmClient({ token: "  ", fetch: fetchMock })).toThrow(
      /fail_job/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(SOURCE).toContain('redirect: LASTFM_REDIRECT');
    expect(SOURCE).toContain("api_key");
    expect(SOURCE).not.toContain("Bearer");
    expect(SOURCE).toContain("LASTFM_MAX_BYTES");
    expect(SOURCE).toContain("AbortSignal.timeout");
  });

  it("GETs recent tracks and top artists with api_key and caches without the secret", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("user.gettopartists")) {
        return json(ARTISTS);
      }
      return json(RECENT);
    });
    const client = new LastfmClient({ token: "secret-key", fetch: fetchMock });
    const dump = await client.fetchDump(" rj ");
    expect(dump.user).toBe("rj");
    expect(dump.scrobbleValues).toEqual([0]);
    expect(dump.artists).toEqual([{ name: "Radiohead", playcount: 0 }]);
    const first = String(fetchMock.mock.calls[0]?.[0]);
    expect(first.startsWith(lastfmMethodUrl("user.getrecenttracks", "rj"))).toBe(
      true,
    );
    expect(first).toContain("api_key=secret-key");
    expect(first).toContain("format=json");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    await client.fetchDump("rj");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget for an empty user before fetch and for HTTP 401 403 404 429", async () => {
    const fetchMock = vi.fn();
    const client = new LastfmClient({ token: "secret-key", fetch: fetchMock });
    await expect(client.fetchDump("  ")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyLastfmHttp(status)).toBe("fail_widget");
      const failing = createLastfmClient({
        token: "secret-key",
        fetch: vi.fn(async () => json({ error: 6 }, status)),
      });
      await expect(failing.fetchDump("rj")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
    }
  });

  it("treats a Last.fm error envelope as an empty identity and caps the body", async () => {
    const empty = createLastfmClient({
      token: "secret-key",
      fetch: vi.fn(async () => json({ error: 6, message: "no user" })),
    });
    await expect(empty.fetchDump("rj")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "lastfm empty user — fail_widget",
    });
    const huge = createLastfmClient({
      token: "secret-key",
      fetch: vi.fn(async () =>
        json(RECENT, 200),
      ),
    });
    const response = new Response("x".repeat(LASTFM_MAX_BYTES + 1), {
      status: 200,
      headers: { "content-length": String(LASTFM_MAX_BYTES + 1) },
    });
    const capped = createLastfmClient({
      token: "secret-key",
      fetch: vi.fn(async () => response),
    });
    await expect(capped.fetchDump("rj")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "lastfm body exceeds 1 MiB — fail_widget",
    });
    void huge;
  });
});
