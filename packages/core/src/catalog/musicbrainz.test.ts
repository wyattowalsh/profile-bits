import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MUSICBRAINZ_ACCEPT,
  MUSICBRAINZ_ARTIST_URL,
  MUSICBRAINZ_AUTH,
  MUSICBRAINZ_DEFAULT_WIDGET_IDS,
  MUSICBRAINZ_FAIL_WIDGET_STATUSES,
  MUSICBRAINZ_FMT,
  MUSICBRAINZ_IDENTITY_KEY,
  MUSICBRAINZ_INTEGRATION_ID,
  MUSICBRAINZ_MAX_BYTES,
  MUSICBRAINZ_MISSING_TOKEN_OUTCOME,
  MUSICBRAINZ_PLUGIN_ID,
  MUSICBRAINZ_REDIRECT,
  MUSICBRAINZ_TIMEOUT_MS,
  MUSICBRAINZ_USER_AGENT,
  MUSICBRAINZ_WIDGET_IDS,
  MUSICBRAINZ_WIDGET_INTEGRATIONS,
  MusicbrainzPluginConfigSchema,
  MusicbrainzWidgetsConfigSchema,
} from "./musicbrainz.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));
const MBID = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";

describe("musicbrainz catalog", () => {
  it("registers auth none, musicbrainz-artist default, and json fmt", () => {
    expect(MUSICBRAINZ_PLUGIN_ID).toBe("musicbrainz");
    expect(MUSICBRAINZ_AUTH).toBe("none");
    expect(MUSICBRAINZ_INTEGRATION_ID).toBe("musicbrainz");
    expect(MUSICBRAINZ_IDENTITY_KEY).toBe("id");
    expect(MUSICBRAINZ_WIDGET_IDS).toEqual([
      "musicbrainz-artist",
      "musicbrainz-releases",
    ]);
    expect(MUSICBRAINZ_WIDGET_IDS).toHaveLength(2);
    expect(MUSICBRAINZ_DEFAULT_WIDGET_IDS).toEqual(["musicbrainz-artist"]);
    expect(MUSICBRAINZ_DEFAULT_WIDGET_IDS).not.toContain(
      "musicbrainz-releases",
    );
    expect(MUSICBRAINZ_WIDGET_INTEGRATIONS["musicbrainz-artist"]).toEqual([
      "musicbrainz",
    ]);
    expect(MUSICBRAINZ_WIDGET_INTEGRATIONS["musicbrainz-releases"]).toEqual([
      "musicbrainz",
    ]);
    expect(MUSICBRAINZ_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(MUSICBRAINZ_USER_AGENT).toBe("profile-bits");
    expect(MUSICBRAINZ_ACCEPT).toBe("application/json");
    expect(MUSICBRAINZ_FMT).toBe("json");
    expect(MUSICBRAINZ_ARTIST_URL).toBe("https://musicbrainz.org/ws/2/artist/");
    expect(MUSICBRAINZ_TIMEOUT_MS).toBe(10_000);
    expect(MUSICBRAINZ_MAX_BYTES).toBe(1_048_576);
    expect(MUSICBRAINZ_REDIRECT).toBe("error");
    expect(MUSICBRAINZ_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    expect(MusicbrainzPluginConfigSchema.parse({ id: MBID })).toEqual({
      id: MBID,
    });
    const parsed = MusicbrainzPluginConfigSchema.parse({
      id: MBID,
      widgets: {
        "musicbrainz-artist": {},
        "musicbrainz-releases": { filename: "releases", animate: true },
      },
    });
    expect(parsed.widgets?.["musicbrainz-artist"]).toEqual({
      filename: "musicbrainz-artist",
      animate: false,
    });
    expect(parsed.widgets?.["musicbrainz-releases"]).toEqual({
      filename: "releases",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(MusicbrainzPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(MusicbrainzPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(MusicbrainzPluginConfigSchema.safeParse({ id: "" }).success).toBe(
      false,
    );
    expect(
      MusicbrainzPluginConfigSchema.safeParse({ id: MBID, token: "x" }).success,
    ).toBe(false);
    expect(
      MusicbrainzPluginConfigSchema.safeParse({
        id: MBID,
        widgets: ["musicbrainz-artist"],
      }).success,
    ).toBe(false);
    expect(
      MusicbrainzWidgetsConfigSchema.safeParse(["musicbrainz-artist"]).success,
    ).toBe(false);
    expect(
      MusicbrainzPluginConfigSchema.safeParse({
        id: MBID,
        widgets: { "musicbrainz-artist": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "musicbrainz.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain("application/json");
    expect(catalogSource).toContain("fmt=json");
  });
});
