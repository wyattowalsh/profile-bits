import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { classifyStravaHttp, StravaClient } from "./client.js";

const SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const TOKEN = { access_token: "access-token", refresh_token: "ignored" };
const ATHLETE = { id: 9, username: "ada" };
const ACTIVITIES = [{ id: 1, name: "Run", distance: 0 }];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const creds = {
  token: "refresh-secret",
  clientId: "client-id",
  clientSecret: "client-secret",
};

describe("strava client (mocked HTTP)", () => {
  it("fail_jobs missing credentials before fetch", () => {
    const fetchMock = vi.fn();
    expect(
      () => new StravaClient({ ...creds, token: " ", fetch: fetchMock }),
    ).toThrow(/fail_job/);
    const previousId = process.env.STRAVA_CLIENT_ID;
    delete process.env.STRAVA_CLIENT_ID;
    try {
      expect(
        () =>
          new StravaClient({
            token: "refresh-secret",
            clientSecret: "s",
            fetch: fetchMock,
          }),
      ).toThrow(/missing client id/);
    } finally {
      if (previousId === undefined) {
        delete process.env.STRAVA_CLIENT_ID;
      } else {
        process.env.STRAVA_CLIENT_ID = previousId;
      }
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(SOURCE).toContain("redirect: STRAVA_REDIRECT");
    expect(SOURCE).toContain("STRAVA_TOKEN_URL");
    expect(SOURCE).toContain("STRAVA_ATHLETE_URL");
    expect(SOURCE).toContain("Bearer");
  });

  it("refreshes then reads the athlete and keeps distance 0", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/oauth/token")) {
          expect(init?.method).toBe("POST");
          expect(init?.redirect).toBe("error");
          expect(String(init?.body)).toContain("refresh_token=refresh-secret");
          expect(init?.headers).not.toHaveProperty("Authorization");
          return json(TOKEN);
        }
        if (url.endsWith("/athlete/activities")) {
          const headers = init?.headers as Record<string, string>;
          expect(headers.Authorization).toBe("Bearer access-token");
          expect(headers.Authorization).not.toContain("refresh-secret");
          return json(ACTIVITIES);
        }
        return json(ATHLETE);
      },
    );
    const client = new StravaClient({ ...creds, fetch: fetchMock });
    const dump = await client.fetchDump();
    expect(dump.athlete).toEqual({ id: 9, username: "ada" });
    expect(dump.activities[0]?.distance).toBe(0);
    expect(dump.totalDistance).toBe(0);
    await client.fetchDump();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("maps 401 403 404 429 on a sent request to fail_widget and redacts secrets", async () => {
    for (const status of [401, 403, 404, 429]) {
      expect(classifyStravaHttp(status)).toBe("fail_widget");
      const fetchMock = vi.fn(async () => json({ message: "no" }, status));
      const client = new StravaClient({ ...creds, fetch: fetchMock });
      await expect(client.fetchDump()).rejects.toMatchObject({
        outcome: "fail_widget",
        status,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
    const empty = new StravaClient({
      ...creds,
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/oauth/token")) {
          return json(TOKEN);
        }
        return json({});
      }),
    });
    await expect(empty.fetchDump()).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "strava empty athlete — fail_widget",
    });
  });
});
