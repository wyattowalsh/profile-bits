import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { SPEEDRUN_MAX_BYTES } from "../../../core/src/catalog/speedrun.ts";
import {
  assertSpeedrunActionToken,
  speedrunRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedSpeedrunUrl,
  classifySpeedrunHttp,
  createSpeedrunClient,
  getSharedSpeedrunClient,
  SpeedrunClient,
  speedrunLookupUrl,
  speedrunPbsUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const LOOKUP = {
  data: [{ id: "abc123", names: { international: "Zelda" }, role: "user" }],
};

const PBS = {
  data: [
    {
      place: 1,
      game: { data: { names: { international: "Ocarina" } } },
      category: { data: { name: "Any%" } },
      run: { times: { primary_t: 65 } },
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
  lookup: unknown = LOOKUP,
  pbs: unknown = PBS,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/personal-bests")) {
      return jsonResponse(pbs);
    }
    if (url.includes("/api/v1/users?")) {
      return jsonResponse(lookup);
    }
    return jsonResponse({}, 404);
  });
}

describe("speedrun client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(speedrunRequiresAuthorization()).toBe(false);
    expect(() => assertSpeedrunActionToken(undefined)).not.toThrow();
    expect(() => assertSpeedrunActionToken("")).not.toThrow();
    expect(
      () => new SpeedrunClient({ token: " ", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client and looks up the user then personal bests", async () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedSpeedrunClient(run, { fetch: fetchMock });
    expect(getSharedSpeedrunClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createSpeedrunClient({ fetch: fetchMock })).not.toBe(first);
    const client = new SpeedrunClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" Zelda ");
    expect(dump.user).toEqual({ id: "abc123", name: "Zelda", role: "user" });
    expect(dump.pbs).toEqual([
      { game: "Ocarina", category: "Any%", place: 1, timeSeconds: 65 },
    ]);
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      speedrunLookupUrl("Zelda"),
      speedrunPbsUrl("abc123"),
    ]);
    expect(speedrunLookupUrl("Zelda")).toBe(
      "https://www.speedrun.com/api/v1/users?lookup=Zelda",
    );
    expect(speedrunPbsUrl("abc123")).toBe(
      "https://www.speedrun.com/api/v1/users/abc123/personal-bests?embed=game%2Ccategory",
    );
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.redirect).toBe("error");
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("Zelda");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps a user when personal bests are empty", async () => {
    const fetchMock = router(LOOKUP, { data: [] });
    const dump = await new SpeedrunClient({ fetch: fetchMock }).fetchDump(
      "Zelda",
    );
    expect(dump.pbs).toEqual([]);
    expect(dump.user.name).toBe("Zelda");
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new SpeedrunClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "speedrun empty user — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      message: "speedrun invalid user — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifySpeedrunHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new SpeedrunClient({ fetch: fetchMock }).fetchDump("Zelda"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty lookup, invalid json, a failed bests body, oversize, and redirect", async () => {
    await expect(
      new SpeedrunClient({
        fetch: vi.fn(async () => jsonResponse({ data: [] })),
      }).fetchDump("Zelda"),
    ).rejects.toMatchObject({ message: "speedrun empty user — fail_widget" });
    await expect(
      new SpeedrunClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("Zelda"),
    ).rejects.toThrow(/invalid json/);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (requestUrl(input).includes("personal-bests")) {
        return jsonResponse({});
      }
      return jsonResponse(LOOKUP);
    });
    await expect(
      new SpeedrunClient({ fetch: fetchMock }).fetchDump("Zelda"),
    ).rejects.toMatchObject({
      message: "speedrun pbs failed — fail_widget",
    });
    await expect(
      new SpeedrunClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(SPEEDRUN_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("Zelda"),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new SpeedrunClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("Zelda"),
    ).rejects.toMatchObject({ message: "speedrun redirect — fail_widget" });
    const redirected = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/api/v1/users" },
        }),
    );
    await expect(
      new SpeedrunClient({ fetch: redirected }).fetchDump("Zelda"),
    ).rejects.toMatchObject({ status: 302 });
    expect(redirected).toHaveBeenCalledTimes(1);
  });

  it("pins https www.speedrun.com and refuses REST /languages", () => {
    expect(() =>
      assertPinnedSpeedrunUrl("http://www.speedrun.com/api/v1/users?lookup=a"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedSpeedrunUrl("https://speedrun.com/api/v1/users?lookup=a"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedSpeedrunUrl("https://www.speedrun.com/api/v1/games"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
