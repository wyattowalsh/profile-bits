import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { EXERCISM_MAX_BYTES } from "../../../core/src/catalog/exercism.ts";
import {
  assertExercismActionToken,
  exercismRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedExercismUrl,
  classifyExercismHttp,
  createExercismClient,
  ExercismClient,
  exercismProfileUrl,
  getSharedExercismClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const PROFILE = {
  profile: {
    handle: "iHiD",
    completed_solutions: 2,
    total_solutions: 0,
  },
  tracks: [{ title: "Rust", num_completed_exercises: 1, num_exercises: 10 }],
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

describe("exercism client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(exercismRequiresAuthorization()).toBe(false);
    expect(() => assertExercismActionToken("")).not.toThrow();
    expect(() => new ExercismClient({ fetch: vi.fn() })).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client and GETs the profile", async () => {
    const run = {};
    const fetchMock = vi.fn(async () => jsonResponse(PROFILE));
    const first = getSharedExercismClient(run, { fetch: fetchMock });
    expect(getSharedExercismClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createExercismClient({ fetch: fetchMock })).not.toBe(first);
    const client = new ExercismClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(" iHiD ");
    expect(dump.profile).toEqual({ handle: "iHiD", completed: 2, total: 0 });
    expect(dump.tracks).toEqual([{ title: "Rust", completed: 1, total: 10 }]);
    expect(requestUrl(fetchMock.mock.calls[0]?.[0] as string)).toBe(
      exercismProfileUrl("iHiD"),
    );
    expect(exercismProfileUrl("iHiD")).toBe(
      "https://exercism.org/api/v2/profiles/iHiD",
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe("profile-bits");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("iHiD");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    await expect(
      new ExercismClient({ fetch: fetchMock }).fetchDump("   "),
    ).rejects.toMatchObject({ message: "exercism empty user — fail_widget" });
    await expect(
      new ExercismClient({ fetch: fetchMock }).fetchDump(
        "https://evil.example",
      ),
    ).rejects.toMatchObject({ message: "exercism invalid user — fail_widget" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyExercismHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new ExercismClient({ fetch: fetchMock }).fetchDump("iHiD"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    },
  );

  it("maps an empty profile, invalid json, oversize, redirect, and 302", async () => {
    await expect(
      new ExercismClient({
        fetch: vi.fn(async () => jsonResponse({ profile: {} })),
      }).fetchDump("iHiD"),
    ).rejects.toMatchObject({ message: "exercism empty user — fail_widget" });
    await expect(
      new ExercismClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("iHiD"),
    ).rejects.toThrow(/invalid json/);
    await expect(
      new ExercismClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(EXERCISM_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("iHiD"),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new ExercismClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("iHiD"),
    ).rejects.toMatchObject({ message: "exercism redirect — fail_widget" });
    const redirected = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example" },
        }),
    );
    await expect(
      new ExercismClient({ fetch: redirected }).fetchDump("iHiD"),
    ).rejects.toMatchObject({ status: 302 });
    expect(redirected).toHaveBeenCalledTimes(1);
  });

  it("pins https exercism.org and refuses REST /languages", () => {
    expect(() =>
      assertPinnedExercismUrl("http://exercism.org/api/v2/profiles/a"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedExercismUrl("https://www.exercism.org/api/v2/profiles/a"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedExercismUrl("https://exercism.org/api/v2/tracks"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
