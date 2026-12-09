import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyHttp } from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { MUSICBRAINZ_MAX_BYTES } from "../../../core/src/catalog/musicbrainz.ts";
import {
  assertMusicbrainzActionToken,
  musicbrainzRequiresAuthorization,
} from "./auth.js";
import {
  assertNotRestLanguages,
  assertPinnedMusicbrainzUrl,
  classifyMusicbrainzHttp,
  createMusicbrainzClient,
  getSharedMusicbrainzClient,
  MusicbrainzClient,
  musicbrainzArtistUrl,
} from "./client.js";

const CLIENT_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "client.ts"),
  "utf8",
);
const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";

const ARTIST = {
  id: MBID,
  name: "Nirvana",
  type: "Group",
  releases: [{ title: "Bleach", date: "1989" }],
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

describe("musicbrainz client (mocked HTTP)", () => {
  it("does not fail the job when the token is missing and sends json fmt", () => {
    expect(musicbrainzRequiresAuthorization()).toBe(false);
    expect(() => assertMusicbrainzActionToken("")).not.toThrow();
    expect(CLIENT_SOURCE).toContain('redirect: "error"');
    expect(CLIENT_SOURCE).toContain("MUSICBRAINZ_ACCEPT");
    expect(CLIENT_SOURCE).toContain("MUSICBRAINZ_FMT");
    expect(CLIENT_SOURCE).toContain('"User-Agent": MUSICBRAINZ_USER_AGENT');
    expect(CLIENT_SOURCE).not.toContain('"fail_job"');
    expect(CLIENT_SOURCE).not.toContain("Bearer");
    expect(CLIENT_SOURCE).not.toMatch(/["']Authorization["']\s*:/);
  });

  it("shares one client and GETs the artist with fmt=json", async () => {
    const run = {};
    const fetchMock = vi.fn(async () => jsonResponse(ARTIST));
    const first = getSharedMusicbrainzClient(run, { fetch: fetchMock });
    expect(getSharedMusicbrainzClient(run, { fetch: vi.fn() })).toBe(first);
    expect(createMusicbrainzClient({ fetch: fetchMock })).not.toBe(first);
    const client = new MusicbrainzClient({
      token: "secret-token",
      fetch: fetchMock,
    });
    const dump = await client.fetchDump(` ${MBID.toUpperCase()} `);
    expect(dump.artist).toEqual({ id: MBID, name: "Nirvana", type: "Group" });
    expect(dump.releases).toEqual([{ title: "Bleach", date: "1989" }]);
    const url = requestUrl(fetchMock.mock.calls[0]?.[0] as string);
    expect(url).toBe(musicbrainzArtistUrl(MBID));
    expect(url).toBe(
      `https://musicbrainz.org/ws/2/artist/${MBID}?fmt=json&inc=releases`,
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe("error");
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/json");
    expect(headers["User-Agent"]).toBe("profile-bits");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("secret-token");
    await client.fetchDump(MBID);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails the widget for an empty identity before any request", async () => {
    const fetchMock = vi.fn();
    await expect(
      new MusicbrainzClient({ fetch: fetchMock }).fetchDump("   "),
    ).rejects.toMatchObject({ message: "musicbrainz empty id — fail_widget" });
    await expect(
      new MusicbrainzClient({ fetch: fetchMock }).fetchDump("not-a-uuid"),
    ).rejects.toMatchObject({
      message: "musicbrainz invalid id — fail_widget",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404, 429])(
    "maps HTTP %s to fail_widget",
    async (status) => {
      expect(classifyMusicbrainzHttp(status)).toBe("fail_widget");
      if (status === 403 || status === 429) {
        expect(classifyHttp({ status })).toBe("fail_after_backoff");
      }
      const fetchMock = vi.fn(async () => jsonResponse({}, status));
      await expect(
        new MusicbrainzClient({ fetch: fetchMock }).fetchDump(MBID),
      ).rejects.toMatchObject({ outcome: "fail_widget", status });
    },
  );

  it("maps an empty artist, invalid json, oversize, redirect, and 302", async () => {
    await expect(
      new MusicbrainzClient({
        fetch: vi.fn(async () => jsonResponse({ id: MBID })),
      }).fetchDump(MBID),
    ).rejects.toMatchObject({ message: "musicbrainz empty id — fail_widget" });
    await expect(
      new MusicbrainzClient({
        fetch: vi.fn(async () => jsonResponse("{")),
      }).fetchDump(MBID),
    ).rejects.toThrow(/invalid json/);
    await expect(
      new MusicbrainzClient({
        fetch: vi.fn(async () =>
          jsonResponse("{}", 200, {
            "content-length": String(MUSICBRAINZ_MAX_BYTES + 1),
          }),
        ),
      }).fetchDump(MBID),
    ).rejects.toThrow(/1 MiB/);
    await expect(
      new MusicbrainzClient({
        fetch: vi.fn(async () => {
          throw new TypeError("unexpected redirect");
        }),
      }).fetchDump(MBID),
    ).rejects.toMatchObject({ message: "musicbrainz redirect — fail_widget" });
    const redirected = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://evil.example" },
        }),
    );
    await expect(
      new MusicbrainzClient({ fetch: redirected }).fetchDump(MBID),
    ).rejects.toMatchObject({ status: 302 });
    expect(redirected).toHaveBeenCalledTimes(1);
  });

  it("pins https musicbrainz.org, fmt=json, and refuses REST /languages", () => {
    expect(() =>
      assertPinnedMusicbrainzUrl(
        `http://musicbrainz.org/ws/2/artist/${MBID}?fmt=json&inc=releases`,
      ),
    ).toThrow(/https only/);
    expect(() =>
      assertPinnedMusicbrainzUrl(
        `https://musicbrainz.org/ws/2/artist/${MBID}?fmt=xml&inc=releases`,
      ),
    ).toThrow(/pinned query/);
    expect(() =>
      assertPinnedMusicbrainzUrl("https://musicbrainz.org/ws/2/release"),
    ).toThrow(/pinned path/);
    expect(() =>
      assertNotRestLanguages(
        "https://api.github.com/repos/octocat/hello/languages",
      ),
    ).toThrow(/REST \/languages/);
  });
});
