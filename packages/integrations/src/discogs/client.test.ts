import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { DISCOGS_MAX_BYTES } from "../../../core/src/catalog/discogs.ts";
import {
  assertNotRestLanguages,
  assertPinnedDiscogsUrl,
  classifyDiscogsHttp,
  createDiscogsClient,
  DiscogsClient,
  discogsCollectionUrl,
  discogsProfileUrl,
  getSharedDiscogsClient,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);
const TOKEN = "secret-token";

const PROFILE = {
  username: "collector",
  name: "Ada",
  avatar_url: "https://i.discogs.com/a.jpg",
  num_collection: 0,
};

const COLLECTION = {
  releases: [
    {
      basic_information: {
        title: "Album",
        year: 1999,
        artists: [{ name: "Artist" }],
      },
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
  profile: unknown = PROFILE,
  collection: unknown = COLLECTION,
): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes("/collection/")) {
      return jsonResponse(collection);
    }
    if (url.includes("/users/")) {
      return jsonResponse(profile);
    }
    return jsonResponse({}, 404);
  });
}

describe("discogs client (mocked HTTP)", () => {
  it("fails the job before any request when the token is missing", () => {
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("DISCOGS_TOKEN_PARAM");
    expect(CLIENT_SOURCE).toContain('"User-Agent": DISCOGS_USER_AGENT');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
    for (const token of [undefined, "", "   "]) {
      const fetchMock = vi.fn();
      expect(() => new DiscogsClient({ token, fetch: fetchMock })).toThrow(
        /fail_job/,
      );
      try {
        new DiscogsClient({ token, fetch: fetchMock });
      } catch (error: unknown) {
        expect(error).toMatchObject({
          name: "DiscogsClientError",
          outcome: "fail_job",
        });
      }
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("shares one client and sends the token as a query parameter", async () => {
    const run = {};
    const fetchMock = router();
    const first = getSharedDiscogsClient(run, {
      token: TOKEN,
      fetch: fetchMock,
    });
    expect(getSharedDiscogsClient(run, { token: TOKEN, fetch: vi.fn() })).toBe(
      first,
    );
    expect(createDiscogsClient({ token: TOKEN, fetch: fetchMock })).not.toBe(
      first,
    );
    const client = new DiscogsClient({ token: TOKEN, fetch: fetchMock });
    const dump = await client.fetchDump(" collector ");
    expect(dump.profile).toEqual({
      id: "collector",
      name: "Ada",
      avatarUrl: "https://i.discogs.com/a.jpg",
      collectionCount: 0,
    });
    expect(dump.releases).toEqual([
      { title: "Album", year: 1999, artist: "Artist" },
    ]);
    const urls = fetchMock.mock.calls.map(
      (call) => new URL(requestUrl(call[0])),
    );
    expect(urls[0]?.origin + (urls[0]?.pathname ?? "")).toBe(
      "https://api.discogs.com/users/collector",
    );
    expect(urls[0]?.searchParams.get("token")).toBe(TOKEN);
    expect(urls[1]?.pathname).toBe(
      "/users/collector/collection/folders/0/releases",
    );
    expect(urls[1]?.searchParams.get("per_page")).toBe("10");
    expect(urls[1]?.searchParams.get("token")).toBe(TOKEN);
    expect(discogsProfileUrl("collector")).toBe(
      "https://api.discogs.com/users/collector",
    );
    expect(discogsCollectionUrl("collector")).toBe(
      "https://api.discogs.com/users/collector/collection/folders/0/releases?per_page=10",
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
    await client.fetchDump("collector");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails the widget for an empty identity before any request when the token is present", async () => {
    const fetchMock = vi.fn();
    const client = new DiscogsClient({ token: TOKEN, fetch: fetchMock });
    await expect(client.fetchDump("   ")).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "discogs empty id — fail_widget",
    });
    await expect(
      client.fetchDump("https://evil.example"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "discogs invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyDiscogsHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new DiscogsClient({ token: TOKEN, fetch: fetchMock }).fetchDump(
          "collector",
        ),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("maps an empty profile, a failed collection, oversize, and a redacted redirect", async () => {
    await expect(
      new DiscogsClient({
        token: TOKEN,
        fetch: vi.fn(async () => jsonResponse({})),
      }).fetchDump("collector"),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: "discogs empty id — fail_widget",
    });
    await expect(
      new DiscogsClient({
        token: TOKEN,
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump("collector"),
    ).rejects.toThrow(/invalid json/);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (requestUrl(input).includes("/collection/")) {
        return jsonResponse({});
      }
      return jsonResponse(PROFILE);
    });
    await expect(
      new DiscogsClient({ token: TOKEN, fetch: fetchMock }).fetchDump(
        "collector",
      ),
    ).rejects.toMatchObject({
      message: "discogs collection failed — fail_widget",
    });
    await expect(
      new DiscogsClient({
        token: TOKEN,
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(DISCOGS_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump("collector"),
    ).rejects.toThrow(/1 MiB/);
    const redirected = vi.fn(async (input: RequestInfo | URL) => {
      throw new TypeError(`unexpected redirect ${requestUrl(input)}`);
    });
    await expect(
      new DiscogsClient({ token: TOKEN, fetch: redirected }).fetchDump(
        "collector",
      ),
    ).rejects.toMatchObject({
      outcome: "fail_widget",
      message: expect.stringContaining("[redacted]") as unknown,
    });
    await expect(
      new DiscogsClient({ token: TOKEN, fetch: redirected }).fetchDump(
        "collector",
      ),
    ).rejects.toThrow(/\[redacted\]/);
    const error = await new DiscogsClient({
      token: TOKEN,
      fetch: redirected,
    })
      .fetchDump("other")
      .then(
        () => {
          throw new Error("expected fail_widget");
        },
        (cause: unknown) => cause,
      );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain(TOKEN);
    const moved = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: `https://evil.example/?token=${TOKEN}` },
        }),
    );
    await expect(
      new DiscogsClient({ token: TOKEN, fetch: moved }).fetchDump("collector"),
    ).rejects.toMatchObject({ outcome: "fail_widget", status: 302 });
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it("pins https api.discogs.com and refuses a token on the bare url", () => {
    expect(() =>
      assertPinnedDiscogsUrl("http://api.discogs.com/users/collector"),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedDiscogsUrl("https://discogs.com/users/collector"),
    ).toThrow(/pinned host/);
    expect(() =>
      assertPinnedDiscogsUrl(
        "https://api.discogs.com/users/collector?token=secret-token",
      ),
    ).toThrow(/send time/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
