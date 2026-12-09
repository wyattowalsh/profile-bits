import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { listenbrainzAuthorizationHeader } from "./auth.js";
import {
  assertPinnedListenbrainzUrl,
  classifyListenbrainzHttp,
  LISTENBRAINZ_MAX_BYTES,
  ListenbrainzClient,
  listenCountUrl,
  listenTracksUrl,
} from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

describe("listenbrainz client (mocked HTTP)", () => {
  it("reads listen-count then listens on the pinned host", async () => {
    expect(listenbrainzAuthorizationHeader()).toEqual({});
    expect(SOURCE).toContain('redirect: "error"');
    expect(SOURCE).not.toContain("Bearer");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/listen-count")) {
        return jsonResponse({ payload: { count: 0 } });
      }
      return jsonResponse({
        payload: {
          listens: [
            { track_metadata: { track_name: "Song", artist_name: "Ada" } },
          ],
        },
      });
    });
    const client = new ListenbrainzClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" Ada_User ");
    expect(dump).toEqual({
      user: "Ada_User",
      listenCount: 0,
      tracks: [{ title: "Song", meta: "Ada" }],
    });
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      listenCountUrl("Ada_User"),
      listenTracksUrl("Ada_User"),
    ]);
    expect(listenCountUrl("Ada_User")).toBe(
      "https://api.listenbrainz.org/1/user/Ada_User/listen-count",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    await client.fetchDump("Ada_User");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails an empty user before fetch and maps 401/403/404/429", async () => {
    const fetchMock = vi.fn();
    await expect(
      new ListenbrainzClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    for (const status of [401, 403, 404, 429]) {
      expect(classifyListenbrainzHttp(status)).toBe("fail_widget");
      await expect(
        new ListenbrainzClient({
          fetch: vi.fn(async () => jsonResponse({}, status)),
        }).fetchDump("ada"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
  });

  it("pins the host, refuses a redirect, and caps the body", async () => {
    expect(() =>
      assertPinnedListenbrainzUrl(
        "http://api.listenbrainz.org/1/user/ada/listen-count",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedListenbrainzUrl(
        "https://evil.example/1/user/ada/listen-count",
      ),
    ).toThrow(/pinned host/);
    await expect(
      new ListenbrainzClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("ada"),
    ).rejects.toMatchObject({ message: "listenbrainz redirect — fail_widget" });
    await expect(
      new ListenbrainzClient({
        fetch: vi.fn(async () =>
          jsonResponse({}, 200, {
            "content-length": String(LISTENBRAINZ_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("ada"),
    ).rejects.toThrow(/1 MiB/);
  });
});
