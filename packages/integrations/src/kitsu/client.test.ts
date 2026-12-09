import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { KITSU_MAX_BYTES } from "../../../core/src/catalog/kitsu.ts";
import { assertKitsuActionToken, kitsuRequiresAuthorization } from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedKitsuUrl,
  classifyKitsuHttp,
  createKitsuClient,
  getSharedKitsuClient,
  KitsuClient,
  kitsuLibraryUrl,
  kitsuUsersUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);

const USERS = {
  data: [
    {
      id: "9",
      attributes: { name: "josh", followersCount: 0, ratingsCount: 3 },
    },
  ],
};

const LIBRARY = {
  data: [{ attributes: { status: "completed" } }],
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
  users: unknown = USERS,
  library: unknown = LIBRARY,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/library-entries")) {
      return jsonResponse(library);
    }
    if (url.includes("/api/edge/users")) {
      return jsonResponse(users);
    }
    return jsonResponse({}, 404);
  });
}

describe("kitsu client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and never sends Authorization", () => {
    expect(kitsuRequiresAuthorization()).toBe(false);
    expect(() => assertKitsuActionToken("")).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("KITSU_ACCEPT");
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client and GETs the user then the library", async () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedKitsuClient(run, { fetch: fetchMock });
    expect(getSharedKitsuClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createKitsuClient({ fetch: fetchMock })).not.toBe(first);
    const client = new KitsuClient({ token: "secret-token", fetch: fetchMock });
    const dump = await client.fetchDump(" josh ");
    expect(dump.user).toEqual({
      id: "9",
      name: "josh",
      followersCount: 0,
      ratingsCount: 3,
    });
    expect(dump.entries).toEqual([{ status: "completed" }]);
    expect(fetchMock.mock.calls.map((call) => requestUrl(call[0]))).toEqual([
      kitsuUsersUrl("josh"),
      kitsuLibraryUrl("9"),
    ]);
    const users = new URL(kitsuUsersUrl("josh"));
    expect(users.origin).toBe("https://kitsu.io");
    expect(users.pathname).toBe("/api/edge/users");
    expect(users.searchParams.get("filter[name]")).toBe("josh");
    expect(kitsuLibraryUrl("9")).toBe(
      "https://kitsu.io/api/edge/users/9/library-entries?page%5Blimit%5D=20",
    );
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.redirect).toBe("error");
      const headers = init.headers as Record<string, string>;
      expect(headers.Accept).toBe("application/vnd.api+json");
      expect(headers["User-Agent"]).toBe("profile-bits");
      expect(headers.Authorization).toBeUndefined();
    }
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump("josh");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps a user when the library is empty", async () => {
    const fetchMock = router(USERS, { data: [] });
    const dump = await new KitsuClient({ fetch: fetchMock }).fetchDump("josh");
    expect(dump.entries).toEqual([]);
    expect(dump.user.followersCount).toBe(0);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    await expect(
      new KitsuClient({ fetch: fetchMock }).fetchDump("   "),
    ).rejects.toMatchObject({ message: "kitsu empty user — fail_widget" });
    await expect(
      new KitsuClient({ fetch: fetchMock }).fetchDump("https://evil.example"),
    ).rejects.toMatchObject({ message: "kitsu invalid user — fail_widget" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyKitsuHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new KitsuClient({ fetch: fetchMock }).fetchDump("josh"),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    },
  );

  it("maps an empty user, invalid json, a failed library, oversize, redirect, and 302", async () => {
    await expect(
      new KitsuClient({
        fetch: vi.fn(async () => jsonResponse({ data: [] })),
      }).fetchDump("josh"),
    ).rejects.toMatchObject({ message: "kitsu empty user — fail_widget" });
    await expect(
      new KitsuClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("josh"),
    ).rejects.toThrow(/invalid json/);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (requestUrl(input).includes("library-entries")) {
        return jsonResponse({});
      }
      return jsonResponse(USERS);
    });
    await expect(
      new KitsuClient({ fetch: fetchMock }).fetchDump("josh"),
    ).rejects.toMatchObject({ message: "kitsu library failed — fail_widget" });
    await expect(
      new KitsuClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(KITSU_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("josh"),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new KitsuClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump("josh"),
    ).rejects.toMatchObject({ message: "kitsu redirect — fail_widget" });
    const redirected = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example" },
        }),
    );
    await expect(
      new KitsuClient({ fetch: redirected }).fetchDump("josh"),
    ).rejects.toMatchObject({ status: 302 });
    expect(redirected).toHaveBeenCalledTimes(1);
  });

  it("pins https kitsu.io and refuses REST /languages", () => {
    expect(() =>
      assertPinnedKitsuUrl("http://kitsu.io/api/edge/users?filter[name]=josh"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedKitsuUrl(
        "https://kitsu.app/api/edge/users?filter[name]=josh",
      ),
    ).toThrow(/pinned host/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
