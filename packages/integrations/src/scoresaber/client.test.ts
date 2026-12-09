import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { SCORESABER_MAX_BYTES } from "../../../core/src/catalog/scoresaber.ts";
import {
  assertScoresaberActionToken,
  scoresaberAuthorizationHeader,
  scoresaberRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedScoresaberUrl,
  classifyScoresaberHttp,
  createScoresaberClient,
  getSharedScoresaberClient,
  SCORESABER_USER_AGENT,
  ScoresaberClient,
  scoresaberPlayerUrl,
  scoresaberScoresUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const PLAYER = {
  id: "123",
  name: "Beet",
  pp: 10,
  rank: 1,
  countryRank: 0,
  country: "US",
};

const SCORES = {
  playerScores: [
    {
      score: { pp: 0, rank: 2 },
      leaderboard: { songName: "Song", songAuthorName: "Artist" },
    },
  ],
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

function router(
  player: unknown = PLAYER,
  scores: unknown = SCORES,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/scores?")) {
      return jsonResponse(scores);
    }
    if (url.endsWith("/full")) {
      return jsonResponse(player);
    }
    return jsonResponse({}, 404);
  });
}

describe("scoresaber client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(SCORESABER_USER_AGENT).toBe("profile-bits");
    expect(scoresaberRequiresAuthorization()).toBe(false);
    expect(scoresaberAuthorizationHeader()).toEqual({});
    expect(() => assertScoresaberActionToken(undefined)).not.toThrow();
    expect(() => assertScoresaberActionToken("")).not.toThrow();
    expect(
      () => new ScoresaberClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run and GETs full then scores", async () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedScoresaberClient(run, { fetch: fetchMock });
    expect(getSharedScoresaberClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createScoresaberClient({ fetch: fetchMock })).not.toBe(first);
    const client = new ScoresaberClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" 123 ");
    expect(dump.player).toEqual({
      id: "123",
      name: "Beet",
      pp: 10,
      rank: 1,
      countryRank: 0,
      country: "US",
    });
    expect(dump.scores).toEqual([
      { song: "Song", author: "Artist", pp: 0, rank: 2 },
    ]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      scoresaberPlayerUrl("123"),
      scoresaberScoresUrl("123"),
    ]);
    expect(urls[0]).toBe("https://scoresaber.com/api/player/123/full");
    expect(urls[1]).toBe(
      "https://scoresaber.com/api/player/123/scores?sort=top&limit=8",
    );
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("123");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps a player when the score list is empty", async () => {
    const fetchMock = router({ id: "4", name: "solo" }, { playerScores: [] });
    const dump = await new ScoresaberClient({ fetch: fetchMock }).fetchDump(
      "4",
    );
    expect(dump).toEqual({ player: { id: "4", name: "solo" }, scores: [] });
    expect(dump.player.rank).toBeUndefined();
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new ScoresaberClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "scoresaber empty id — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "scoresaber invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyScoresaberHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new ScoresaberClient({ fetch: fetchMock }).fetchDump("123"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty player, invalid json, and a failed scores body to fail_widget", async () => {
    await expect(
      new ScoresaberClient({
        fetch: vi.fn(async () => jsonResponse({})),
      }).fetchDump("123"),
    ).rejects.toMatchObject({ message: "scoresaber empty id — fail_widget" });
    await expect(
      new ScoresaberClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("123"),
    ).rejects.toThrow(/invalid json/);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (requestUrl(input).includes("/scores?")) {
        return jsonResponse({ error: "no" });
      }
      return jsonResponse(PLAYER);
    });
    await expect(
      new ScoresaberClient({ fetch: fetchMock }).fetchDump("123"),
    ).rejects.toMatchObject({
      message: "scoresaber scores failed — fail_widget",
    });
  });

  it("rejects a body over 1 MiB, a redirect, and a 302", async () => {
    await expect(
      new ScoresaberClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(SCORESABER_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("123"),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new ScoresaberClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("123"),
    ).rejects.toMatchObject({ message: "scoresaber redirect — fail_widget" });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/api/player/1/full" },
        }),
    );
    await expect(
      new ScoresaberClient({ fetch: fetchMock }).fetchDump("123"),
    ).rejects.toMatchObject({ outcome: "fail_widget", status: 302 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pins https scoresaber.com and refuses REST /languages", () => {
    expect(() =>
      assertPinnedScoresaberUrl("http://scoresaber.com/api/player/1/full"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedScoresaberUrl(
        "https://user:pass@scoresaber.com/api/player/1/full",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedScoresaberUrl("https://api.scoresaber.com/api/player/1/full"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedScoresaberUrl("https://scoresaber.com/api/player/1"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertPinnedScoresaberUrl(
        "https://scoresaber.com/api/player/1/scores?sort=recent&limit=8",
      ),
    ).toThrow(/pinned query/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
