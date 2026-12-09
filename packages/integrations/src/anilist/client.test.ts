import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { anilistAuthorizationHeader } from "./auth.js";
import {
  ANILIST_ACTIVITY_QUERY,
  ANILIST_MAX_BYTES,
  ANILIST_USER_QUERY,
  AnilistClient,
  anilistCacheKey,
  assertAnilistUrl,
  classifyAnilistHttp,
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

describe("anilist client (mocked HTTP)", () => {
  it("POSTs the user query then the activity query and caches both", async () => {
    expect(anilistAuthorizationHeader()).toEqual({});
    expect(SOURCE).toContain('redirect: "error"');
    expect(SOURCE).toContain("JSON.stringify");
    expect(SOURCE).not.toContain("Bearer");
    const userKey = anilistCacheKey(ANILIST_USER_QUERY, { name: "ada" });
    const activityKey = anilistCacheKey(ANILIST_ACTIVITY_QUERY, { userId: 4 });
    expect(JSON.parse(userKey)).toEqual({
      query: ANILIST_USER_QUERY,
      variables: { name: "ada" },
    });
    expect(JSON.parse(activityKey)).toEqual({
      query: ANILIST_ACTIVITY_QUERY,
      variables: { userId: 4 },
    });
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as { query: string };
        if (body.query === ANILIST_USER_QUERY) {
          return jsonResponse({
            data: {
              User: {
                id: 4,
                name: "Ada",
                statistics: {
                  anime: { statuses: [{ status: "COMPLETED", count: 0 }] },
                },
              },
            },
          });
        }
        return jsonResponse({
          data: {
            Page: {
              activities: [
                {
                  createdAt: 10,
                  status: "watched",
                  media: { title: { romaji: "Show" } },
                },
              ],
            },
          },
        });
      },
    );
    const client = new AnilistClient({ fetch: fetchMock });
    const dump = await client.fetchDump(" ada ");
    expect(dump.parts).toEqual([{ label: "Anime Completed · 0", value: 0 }]);
    expect(dump.activity).toEqual([{ at: 10, label: "Show · watched" }]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://graphql.anilist.co",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(
      (init.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    await client.fetchDump("ada");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails an empty user before fetch and maps 403 to fail_widget", async () => {
    const fetchMock = vi.fn();
    await expect(
      new AnilistClient({ fetch: fetchMock }).fetchDump(" "),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(classifyAnilistHttp(403)).toBe("fail_widget");
    expect(classifyHttp({ status: 403 })).toBe("fail_after_backoff");
    for (const status of [401, 403, 404, 429]) {
      await expect(
        new AnilistClient({
          fetch: vi.fn(async () => jsonResponse({}, status)),
        }).fetchDump("ada"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    }
    await expect(
      new AnilistClient({
        fetch: vi.fn(async () => jsonResponse({ data: { User: null } })),
      }).fetchDump("ada"),
    ).rejects.toMatchObject({ message: "anilist empty user — fail_widget" });
  });

  it("pins the host, refuses a redirect, and caps the body", async () => {
    expect(() => assertAnilistUrl("http://graphql.anilist.co")).toThrow(
      /pinned/,
    );
    expect(() => assertAnilistUrl("https://evil.example")).toThrow(
      /pinned host/,
    );
    await expect(
      new AnilistClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("ada"),
    ).rejects.toMatchObject({ message: "anilist redirect — fail_widget" });
    await expect(
      new AnilistClient({
        fetch: vi.fn(async () =>
          jsonResponse({}, 200, {
            "content-length": String(ANILIST_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("ada"),
    ).rejects.toThrow(/1 MiB/);
  });
});
