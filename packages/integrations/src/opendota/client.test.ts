import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  OPENDOTA_MAX_BYTES,
  OPENDOTA_TIMEOUT_MS,
} from "../../../core/src/catalog/opendota.ts";
import {
  assertOpendotaActionToken,
  opendotaAuthorizationHeader,
  opendotaRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedOpendotaUrl,
  classifyOpendotaHttp,
  createOpendotaClient,
  getSharedOpendotaClient,
  OPENDOTA_USER_AGENT,
  OpendotaClient,
  opendotaHeroesUrl,
  opendotaPlayerUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const PLAYER = {
  profile: { account_id: 86745912, personaname: "Arteezy" },
  rank_tier: 80,
  leaderboard_rank: 0,
  mmr_estimate: { estimate: 5000 },
};

const HEROES = [{ hero_id: 1, localized_name: "Anti-Mage", games: 10, win: 0 }];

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
  heroes: unknown = HEROES,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.endsWith("/heroes")) {
      return jsonResponse(heroes);
    }
    if (url.includes("/api/players/")) {
      return jsonResponse(player);
    }
    return jsonResponse({ error: "nope" }, 404);
  });
}

describe("opendota client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(OPENDOTA_TIMEOUT_MS).toBe(10_000);
    expect(OPENDOTA_MAX_BYTES).toBe(1_048_576);
    expect(OPENDOTA_USER_AGENT).toBe("profile-bits");
    expect(opendotaRequiresAuthorization()).toBe(false);
    expect(opendotaAuthorizationHeader()).toEqual({});
    expect("Authorization" in opendotaAuthorizationHeader()).toBe(false);
    expect(() => assertOpendotaActionToken(undefined)).not.toThrow();
    expect(() => assertOpendotaActionToken("")).not.toThrow();
    expect(() => assertOpendotaActionToken("   ")).not.toThrow();
    expect(
      () => new OpendotaClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).toContain('"User-Agent": OPENDOTA_USER_AGENT');
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
    const fetchMock = router();
    const client = new OpendotaClient({ fetch: fetchMock });
    return client.fetchDump("1").then(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedOpendotaClient(run, { fetch: fetchMock });
    const second = getSharedOpendotaClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedOpendotaClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createOpendotaClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs the player then heroes with the profile-bits agent", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new OpendotaClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<OpendotaClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" 86745912 ");
      expect(timeout).toHaveBeenCalledTimes(2);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.player).toEqual({
      id: "86745912",
      name: "Arteezy",
      rankTier: 80,
      leaderboardRank: 0,
      estimate: 5000,
    });
    expect(dump.heroes).toEqual([
      { heroId: 1, name: "Anti-Mage", games: 10, win: 0 },
    ]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      opendotaPlayerUrl("86745912"),
      opendotaHeroesUrl("86745912"),
    ]);
    expect(urls[0]).toBe("https://api.opendota.com/api/players/86745912");
    expect(urls[1]).toBe(
      "https://api.opendota.com/api/players/86745912/heroes",
    );
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.method).toBe("GET");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("86745912");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps a player when the heroes list is empty", async () => {
    const fetchMock = router(
      { profile: { account_id: 1, personaname: "solo" } },
      [],
    );
    const client = new OpendotaClient({ fetch: fetchMock });
    const dump = await client.fetchDump("1");
    expect(dump).toEqual({ player: { id: "1", name: "solo" }, heroes: [] });
    expect(dump.player.rankTier).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new OpendotaClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      name: "OpendotaClientError",
      outcome: "fail_widget",
      message: "opendota empty id — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "opendota invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyOpendotaHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ error: "no" }, status),
      );
      const client = new OpendotaClient({ fetch: fetchMock });
      await expect(client.fetchDump("86745912")).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty player and invalid json to fail_widget", async () => {
    const empty = new OpendotaClient({
      fetch: vi.fn(async () => jsonResponse({})),
    });
    await expect(empty.fetchDump("86745912")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "opendota empty id — fail_widget",
    });
    const invalid = new OpendotaClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("86745912")).rejects.toThrow(/invalid json/);
  });

  it("fails the widget when heroes fail after the player", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/heroes")) {
        return jsonResponse({ error: "no" });
      }
      return jsonResponse(PLAYER);
    });
    const client = new OpendotaClient({ fetch: fetchMock });
    await expect(client.fetchDump("86745912")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "opendota heroes failed — fail_widget",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects a body over 1 MiB and a redirect failure", async () => {
    const oversized = new OpendotaClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(OPENDOTA_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("86745912")).rejects.toThrow(/1 MiB/);

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(OPENDOTA_MAX_BYTES + 1));
        controller.close();
      },
    });
    const longBody = new OpendotaClient({
      fetch: vi.fn(async () => new Response(stream, { status: 200 })),
    });
    await expect(longBody.fetchDump("86745912")).rejects.toThrow(/1 MiB/);

    const redirected = new OpendotaClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("86745912")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "opendota redirect — fail_widget",
    });

    const timeout = new OpendotaClient({
      fetch: vi.fn(async () => {
        throw new DOMException(
          "The operation was aborted due to timeout",
          "TimeoutError",
        );
      }),
    });
    await expect(timeout.fetchDump("86745912")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "opendota timeout — fail_widget",
    });
  });

  it("fails the widget on a 302 and does not follow it", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/api/players/1" },
        }),
    );
    const client = new OpendotaClient({ fetch: fetchMock });
    await expect(client.fetchDump("86745912")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyOpendotaHttp(302)).toBe("fail_widget");
  });

  it("pins https api.opendota.com and refuses REST /languages", () => {
    expect(() =>
      assertPinnedOpendotaUrl("http://api.opendota.com/api/players/1"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedOpendotaUrl(
        "https://user:pass@api.opendota.com/api/players/1",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedOpendotaUrl("https://opendota.com/api/players/1"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedOpendotaUrl("https://api.opendota.com/api/heroes"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertPinnedOpendotaUrl("https://api.opendota.com/api/players/1?x=1"),
    ).toThrow(/pinned query/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
    expect(opendotaPlayerUrl("1")).toBe(
      "https://api.opendota.com/api/players/1",
    );
    expect(opendotaHeroesUrl("1")).toBe(
      "https://api.opendota.com/api/players/1/heroes",
    );
  });
});
