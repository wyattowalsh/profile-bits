import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  LISTENBRAINZ_AUTH,
  LISTENBRAINZ_DEFAULT_WIDGET_IDS,
  LISTENBRAINZ_FAIL_WIDGET_STATUSES,
  LISTENBRAINZ_IDENTITY_KEY,
  LISTENBRAINZ_INTEGRATION_ID,
  LISTENBRAINZ_MAX_BYTES,
  LISTENBRAINZ_MISSING_TOKEN_OUTCOME,
  LISTENBRAINZ_ORIGIN,
  LISTENBRAINZ_PLUGIN_ID,
  LISTENBRAINZ_REDIRECT,
  LISTENBRAINZ_TIMEOUT_MS,
  LISTENBRAINZ_USER_AGENT,
  LISTENBRAINZ_WIDGET_IDS,
  LISTENBRAINZ_WIDGET_INTEGRATIONS,
  ListenbrainzPluginConfigSchema,
  ListenbrainzWidgetsConfigSchema,
} from "./listenbrainz.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("listenbrainz catalog", () => {
  it("registers auth none and lb-listens as the default", () => {
    expect(LISTENBRAINZ_PLUGIN_ID).toBe("listenbrainz");
    expect(LISTENBRAINZ_AUTH).toBe("none");
    expect(LISTENBRAINZ_INTEGRATION_ID).toBe("listenbrainz");
    expect(LISTENBRAINZ_IDENTITY_KEY).toBe("user");
    expect(LISTENBRAINZ_WIDGET_IDS).toEqual(["lb-listens", "lb-tracks"]);
    expect(LISTENBRAINZ_DEFAULT_WIDGET_IDS).toEqual(["lb-listens"]);
    expect(LISTENBRAINZ_DEFAULT_WIDGET_IDS).not.toContain("lb-tracks");
    expect(LISTENBRAINZ_WIDGET_INTEGRATIONS["lb-listens"]).toEqual([
      "listenbrainz",
    ]);
    expect(LISTENBRAINZ_WIDGET_INTEGRATIONS["lb-tracks"]).toEqual([
      "listenbrainz",
    ]);
    expect(LISTENBRAINZ_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(LISTENBRAINZ_ORIGIN).toBe("https://api.listenbrainz.org");
    expect(LISTENBRAINZ_USER_AGENT).toBe("profile-bits");
    expect(LISTENBRAINZ_TIMEOUT_MS).toBe(10_000);
    expect(LISTENBRAINZ_MAX_BYTES).toBe(1_048_576);
    expect(LISTENBRAINZ_REDIRECT).toBe("error");
    expect(LISTENBRAINZ_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget defaults", () => {
    expect(ListenbrainzPluginConfigSchema.parse({ user: "lucifer" })).toEqual({
      user: "lucifer",
    });
    const parsed = ListenbrainzPluginConfigSchema.parse({
      user: " lucifer ",
      widgets: {
        "lb-listens": {},
        "lb-tracks": { filename: "tracks", animate: true },
      },
    });
    expect(parsed.user).toBe("lucifer");
    expect(parsed.widgets?.["lb-listens"]).toEqual({
      filename: "lb-listens",
      animate: false,
    });
    expect(parsed.widgets?.["lb-tracks"]).toEqual({
      filename: "tracks",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, and an id list", () => {
    expect(Object.keys(ListenbrainzPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(ListenbrainzPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(ListenbrainzPluginConfigSchema.safeParse({ user: " " }).success).toBe(
      false,
    );
    expect(
      ListenbrainzPluginConfigSchema.safeParse({
        user: "lucifer",
        widgets: ["lb-listens"],
      }).success,
    ).toBe(false);
    expect(
      ListenbrainzWidgetsConfigSchema.safeParse(["lb-listens"]).success,
    ).toBe(false);
    expect(
      ListenbrainzPluginConfigSchema.safeParse({
        user: "lucifer",
        widgets: { "lb-listens": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "listenbrainz.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
