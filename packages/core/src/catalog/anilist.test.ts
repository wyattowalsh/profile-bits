import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ANILIST_AUTH,
  ANILIST_DEFAULT_WIDGET_IDS,
  ANILIST_FAIL_WIDGET_STATUSES,
  ANILIST_GRAPHQL_URL,
  ANILIST_IDENTITY_KEY,
  ANILIST_INTEGRATION_ID,
  ANILIST_MAX_BYTES,
  ANILIST_MISSING_TOKEN_OUTCOME,
  ANILIST_PLUGIN_ID,
  ANILIST_REDIRECT,
  ANILIST_TIMEOUT_MS,
  ANILIST_USER_AGENT,
  ANILIST_WIDGET_IDS,
  ANILIST_WIDGET_INTEGRATIONS,
  AnilistPluginConfigSchema,
  AnilistWidgetsConfigSchema,
} from "./anilist.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("anilist catalog", () => {
  it("registers auth none and anilist-overview as the default", () => {
    expect(ANILIST_PLUGIN_ID).toBe("anilist");
    expect(ANILIST_AUTH).toBe("none");
    expect(ANILIST_INTEGRATION_ID).toBe("anilist");
    expect(ANILIST_IDENTITY_KEY).toBe("user");
    expect(ANILIST_WIDGET_IDS).toEqual([
      "anilist-overview",
      "anilist-activity",
    ]);
    expect(ANILIST_DEFAULT_WIDGET_IDS).toEqual(["anilist-overview"]);
    expect(ANILIST_DEFAULT_WIDGET_IDS).not.toContain("anilist-activity");
    expect(ANILIST_WIDGET_INTEGRATIONS["anilist-overview"]).toEqual([
      "anilist",
    ]);
    expect(ANILIST_WIDGET_INTEGRATIONS["anilist-activity"]).toEqual([
      "anilist",
    ]);
    expect(ANILIST_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(ANILIST_GRAPHQL_URL).toBe("https://graphql.anilist.co");
    expect(ANILIST_USER_AGENT).toBe("profile-bits");
    expect(ANILIST_TIMEOUT_MS).toBe(10_000);
    expect(ANILIST_MAX_BYTES).toBe(1_048_576);
    expect(ANILIST_REDIRECT).toBe("error");
    expect(ANILIST_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget defaults", () => {
    expect(AnilistPluginConfigSchema.parse({ user: "anilist" })).toEqual({
      user: "anilist",
    });
    const parsed = AnilistPluginConfigSchema.parse({
      user: " anilist ",
      widgets: {
        "anilist-overview": {},
        "anilist-activity": { filename: "activity", animate: true },
      },
    });
    expect(parsed.user).toBe("anilist");
    expect(parsed.widgets?.["anilist-overview"]).toEqual({
      filename: "anilist-overview",
      animate: false,
    });
    expect(parsed.widgets?.["anilist-activity"]).toEqual({
      filename: "activity",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, and an id list", () => {
    expect(Object.keys(AnilistPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(AnilistPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(AnilistPluginConfigSchema.safeParse({ user: " " }).success).toBe(
      false,
    );
    expect(
      AnilistPluginConfigSchema.safeParse({
        user: "anilist",
        widgets: ["anilist-overview"],
      }).success,
    ).toBe(false);
    expect(
      AnilistWidgetsConfigSchema.safeParse(["anilist-overview"]).success,
    ).toBe(false);
    expect(
      AnilistPluginConfigSchema.safeParse({
        user: "anilist",
        widgets: { "anilist-overview": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "anilist.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
