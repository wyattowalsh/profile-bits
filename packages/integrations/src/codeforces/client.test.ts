import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import {
  CODEFORCES_MAX_BYTES,
  CODEFORCES_TIMEOUT_MS,
} from "../../../core/src/catalog/codeforces.ts";
import {
  assertCodeforcesActionToken,
  codeforcesAuthorizationHeader,
  codeforcesRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedCodeforcesUrl,
  CODEFORCES_USER_AGENT,
  CodeforcesClient,
  classifyCodeforcesHttp,
  codeforcesUserInfoUrl,
  codeforcesUserRatingUrl,
  createCodeforcesClient,
  getSharedCodeforcesClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const USER_INFO = {
  status: "OK",
  result: [
    {
      handle: "tourist",
      rating: 0,
      maxRating: 3979,
      rank: "legendary grandmaster",
      maxRank: "legendary grandmaster",
      extra: true,
    },
  ],
};

const USER_RATING = {
  status: "OK",
  result: [
    {
      contestId: 1,
      contestName: "Round 1",
      handle: "tourist",
      rank: 1,
      oldRating: 0,
      newRating: 0,
      ratingUpdateTimeSeconds: 1_710_000_000,
      extra: true,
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
  info: unknown = USER_INFO,
  rating: unknown = USER_RATING,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.startsWith("https://codeforces.com/api/user.info?")) {
      return jsonResponse(info);
    }
    if (url.startsWith("https://codeforces.com/api/user.rating?")) {
      return jsonResponse(rating);
    }
    return jsonResponse({ status: "FAILED" }, 404);
  });
}

describe("codeforces client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(CODEFORCES_TIMEOUT_MS).toBe(10_000);
    expect(CODEFORCES_MAX_BYTES).toBe(1_048_576);
    expect(CODEFORCES_USER_AGENT).toBe("profile-bits");
    expect(codeforcesRequiresAuthorization()).toBe(false);
    expect(codeforcesAuthorizationHeader()).toEqual({});
    expect("Authorization" in codeforcesAuthorizationHeader()).toBe(false);
    expect(() => assertCodeforcesActionToken(undefined)).not.toThrow();
    expect(() => assertCodeforcesActionToken("")).not.toThrow();
    expect(() => assertCodeforcesActionToken("   ")).not.toThrow();
    expect(
      () => new CodeforcesClient({ token: "", fetch: vi.fn() }),
    ).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("AbortSignal.timeout");
    expect(CLIENT_SOURCE).toContain("JSON.parse");
    expect(CLIENT_SOURCE).toContain('"User-Agent": CODEFORCES_USER_AGENT');
    expect(CLIENT_SOURCE).not.toContain(".json()");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client per run", () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedCodeforcesClient(run, { fetch: fetchMock });
    const second = getSharedCodeforcesClient(run, { fetch: vi.fn() });
    expect(first).toBe(second);
    expect(getSharedCodeforcesClient({}, { fetch: fetchMock })).not.toBe(first);
    expect(createCodeforcesClient({ fetch: fetchMock })).not.toBe(first);
  });

  it("GETs user.info then user.rating with the profile-bits agent", async () => {
    const fetchMock = router();
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const client = new CodeforcesClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    let dump: Awaited<ReturnType<CodeforcesClient["fetchDump"]>>;
    try {
      dump = await client.fetchDump(" tourist ");
      expect(timeout).toHaveBeenCalledTimes(2);
      expect(timeout).toHaveBeenCalledWith(10_000);
    } finally {
      timeout.mockRestore();
    }
    expect(dump.user).toEqual({
      handle: "tourist",
      rating: 0,
      maxRating: 3979,
      rank: "legendary grandmaster",
      maxRank: "legendary grandmaster",
    });
    expect(dump.contests).toEqual([
      {
        contestId: 1,
        contestName: "Round 1",
        rank: 1,
        newRating: 0,
        ratingUpdateTimeSeconds: 1_710_000_000,
      },
    ]);
    const urls = fetchMock.mock.calls.map((call) => requestUrl(call[0]));
    expect(urls).toEqual([
      codeforcesUserInfoUrl("tourist"),
      codeforcesUserRatingUrl("tourist"),
    ]);
    expect(urls[0]).toBe(
      "https://codeforces.com/api/user.info?handles=tourist",
    );
    expect(urls[1]).toBe(
      "https://codeforces.com/api/user.rating?handle=tourist",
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
    await client.fetchDump("tourist");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps an unrated user when user.rating is an empty list", async () => {
    const fetchMock = router(
      { status: "OK", result: [{ handle: "newbie" }] },
      { status: "OK", result: [] },
    );
    const client = new CodeforcesClient({ fetch: fetchMock });
    const dump = await client.fetchDump("newbie");
    expect(dump).toEqual({ user: { handle: "newbie" }, contests: [] });
    expect(dump.user.rating).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    const client = new CodeforcesClient({ fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      name: "CodeforcesClientError",
      outcome: "fail_widget",
      message: "codeforces empty user — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeforces invalid user — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyCodeforcesHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () =>
        jsonResponse({ status: "FAILED" }, status),
      );
      const client = new CodeforcesClient({ fetch: fetchMock });
      const error = await client.fetchDump("tourist").then(
        () => {
          throw new Error("expected fail_widget");
        },
        (cause: unknown) => cause,
      );
      expect(error).toMatchObject({ outcome: "fail_widget", status });
      expect(error).not.toMatchObject({ outcome: "fail_job" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty user and invalid json to fail_widget", async () => {
    const empty = new CodeforcesClient({
      fetch: vi.fn(async () => jsonResponse({ status: "OK", result: [] })),
    });
    await expect(empty.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeforces empty user — fail_widget",
    });
    const failed = new CodeforcesClient({
      fetch: vi.fn(async () =>
        jsonResponse({ status: "FAILED", comment: "not found" }),
      ),
    });
    await expect(failed.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
    });
    const invalid = new CodeforcesClient({
      fetch: vi.fn(async () => jsonResponse("{")),
    });
    await expect(invalid.fetchDump("tourist")).rejects.toThrow(/invalid json/);
  });

  it("fails the widget when user.rating fails after user.info", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("/api/user.info?")) {
        return jsonResponse(USER_INFO);
      }
      return jsonResponse({ status: "FAILED", comment: "rating" });
    });
    const client = new CodeforcesClient({ fetch: fetchMock });
    await expect(client.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeforces user.rating failed — fail_widget",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects a body over 1 MiB and a redirect failure", async () => {
    const oversized = new CodeforcesClient({
      fetch: vi.fn(async () =>
        jsonResponse("{}", 200, {
          "content-length": String(CODEFORCES_MAX_BYTES + 1),
        }),
      ),
    });
    await expect(oversized.fetchDump("tourist")).rejects.toThrow(/1 MiB/);

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(CODEFORCES_MAX_BYTES + 1));
        controller.close();
      },
    });
    const longBody = new CodeforcesClient({
      fetch: vi.fn(async () => new Response(stream, { status: 200 })),
    });
    await expect(longBody.fetchDump("tourist")).rejects.toThrow(/1 MiB/);

    const redirected = new CodeforcesClient({
      fetch: vi.fn(async () => {
        throw new TypeError("unexpected redirect");
      }),
    });
    await expect(redirected.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeforces redirect — fail_widget",
    });

    const timeout = new CodeforcesClient({
      fetch: vi.fn(async () => {
        throw new DOMException(
          "The operation was aborted due to timeout",
          "TimeoutError",
        );
      }),
    });
    await expect(timeout.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "codeforces timeout — fail_widget",
    });
  });

  it("fails the widget on a 302 and does not follow it", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("evil.example")) {
        return jsonResponse(USER_INFO);
      }
      return new Response(null, {
        status: 302,
        headers: { location: "https://evil.example/api/user.info" },
      });
    });
    const client = new CodeforcesClient({ fetch: fetchMock });
    await expect(client.fetchDump("tourist")).rejects.toMatchObject({
      outcome: "fail_widget",
      status: 302,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(classifyCodeforcesHttp(302)).toBe("fail_widget");
  });

  it("pins https codeforces.com and refuses REST /languages", () => {
    expect(() =>
      assertPinnedCodeforcesUrl(
        "http://codeforces.com/api/user.info?handles=tourist",
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedCodeforcesUrl(
        "https://user:pass@codeforces.com/api/user.info?handles=tourist",
      ),
    ).toThrow(/userinfo/);
    expect(() =>
      assertPinnedCodeforcesUrl(
        "https://www.codeforces.com/api/user.info?handles=tourist",
      ),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedCodeforcesUrl(
        "https://codeforces.com/api/user.status?handle=tourist",
      ),
    ).toThrow(/pinned path/);
    expect(() =>
      assertPinnedCodeforcesUrl(
        "https://codeforces.com/api/user.info?handles=tourist&lang=en",
      ),
    ).toThrow(/pinned query/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
    expect(codeforcesUserInfoUrl("tourist")).toBe(
      "https://codeforces.com/api/user.info?handles=tourist",
    );
    expect(codeforcesUserRatingUrl("tourist")).toBe(
      "https://codeforces.com/api/user.rating?handle=tourist",
    );
  });
});
