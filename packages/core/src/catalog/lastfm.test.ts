import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  LASTFM_AUTH,
  LASTFM_DEFAULT_WIDGET_IDS,
  LASTFM_FAIL_WIDGET_STATUSES,
  LASTFM_HOST,
  LASTFM_IDENTITY_KEY,
  LASTFM_INTEGRATION_ID,
  LASTFM_MAX_BYTES,
  LASTFM_MISSING_TOKEN_OUTCOME,
  LASTFM_ORIGIN,
  LASTFM_PATH,
  LASTFM_PLUGIN_ID,
  LASTFM_REDIRECT,
  LASTFM_TIMEOUT_MS,
  LASTFM_USER_AGENT,
  LASTFM_WIDGET_IDS,
  LASTFM_WIDGET_INTEGRATIONS,
  LastfmPluginConfigSchema,
  LastfmWidgetsConfigSchema,
} from "./lastfm.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("lastfm catalog", () => {
  it("registers required query-key auth and the lastfm-scrobbles default", () => {
    expect(LASTFM_PLUGIN_ID).toBe("lastfm");
    expect(LASTFM_AUTH).toBe("required");
    expect(LASTFM_INTEGRATION_ID).toBe("lastfm");
    expect(LASTFM_IDENTITY_KEY).toBe("user");
    expect(LASTFM_WIDGET_IDS).toEqual(["lastfm-scrobbles", "lastfm-artists"]);
    expect(LASTFM_DEFAULT_WIDGET_IDS).toEqual(["lastfm-scrobbles"]);
    expect(LASTFM_DEFAULT_WIDGET_IDS).not.toContain("lastfm-artists");
    expect(LASTFM_WIDGET_INTEGRATIONS["lastfm-scrobbles"]).toEqual(["lastfm"]);
    expect(LASTFM_WIDGET_INTEGRATIONS["lastfm-artists"]).toEqual(["lastfm"]);
    expect(LASTFM_MISSING_TOKEN_OUTCOME).toBe("fail_job");
    expect(LASTFM_ORIGIN).toBe("https://ws.audioscrobbler.com");
    expect(LASTFM_HOST).toBe("ws.audioscrobbler.com");
    expect(LASTFM_PATH).toBe("/2.0/");
    expect(LASTFM_USER_AGENT).toBe("profile-bits");
    expect(LASTFM_TIMEOUT_MS).toBe(10_000);
    expect(LASTFM_MAX_BYTES).toBe(1_048_576);
    expect(LASTFM_REDIRECT).toBe("error");
    expect(LASTFM_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(LastfmPluginConfigSchema.parse({ user: "rj" })).toEqual({
      user: "rj",
    });
    const parsed = LastfmPluginConfigSchema.parse({
      user: "rj",
      token_env: "LASTFM_TOKEN",
      widgets: {
        "lastfm-scrobbles": {},
        "lastfm-artists": { filename: "artists", animate: true },
      },
    });
    expect(parsed.token_env).toBe("LASTFM_TOKEN");
    expect(parsed.widgets?.["lastfm-scrobbles"]).toEqual({
      filename: "lastfm-scrobbles",
      animate: false,
    });
    expect(parsed.widgets?.["lastfm-artists"]).toEqual({
      filename: "artists",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(LastfmPluginConfigSchema.shape)).toEqual([
      "user",
      "token_env",
      "widgets",
    ]);
    expect(LastfmPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(LastfmPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      LastfmPluginConfigSchema.safeParse({ user: "rj", api_key: "x" }).success,
    ).toBe(false);
    expect(
      LastfmPluginConfigSchema.safeParse({ user: "rj", url: "https://x" })
        .success,
    ).toBe(false);
    expect(
      LastfmPluginConfigSchema.safeParse({ user: "rj", headers: {} }).success,
    ).toBe(false);
    expect(
      LastfmPluginConfigSchema.safeParse({ user: "rj", bits: ["Sparkline"] })
        .success,
    ).toBe(false);
    expect(
      LastfmPluginConfigSchema.safeParse({
        user: "rj",
        widgets: ["lastfm-scrobbles"],
      }).success,
    ).toBe(false);
    expect(
      LastfmWidgetsConfigSchema.safeParse(["lastfm-scrobbles"]).success,
    ).toBe(false);
    expect(
      LastfmPluginConfigSchema.safeParse({
        user: "rj",
        widgets: { "lastfm-scrobbles": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(join(catalogDir, "lastfm.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
