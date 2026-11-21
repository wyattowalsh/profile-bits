import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  KITSU_ACCEPT,
  KITSU_AUTH,
  KITSU_DEFAULT_WIDGET_IDS,
  KITSU_FAIL_WIDGET_STATUSES,
  KITSU_IDENTITY_KEY,
  KITSU_INTEGRATION_ID,
  KITSU_MAX_BYTES,
  KITSU_MISSING_TOKEN_OUTCOME,
  KITSU_PLUGIN_ID,
  KITSU_REDIRECT,
  KITSU_TIMEOUT_MS,
  KITSU_USER_AGENT,
  KITSU_USERS_URL,
  KITSU_WIDGET_IDS,
  KITSU_WIDGET_INTEGRATIONS,
  KitsuPluginConfigSchema,
  KitsuWidgetsConfigSchema,
} from "./kitsu.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("kitsu catalog", () => {
  it("registers auth none, kitsu-user default, and the kitsu integration", () => {
    expect(KITSU_PLUGIN_ID).toBe("kitsu");
    expect(KITSU_AUTH).toBe("none");
    expect(KITSU_INTEGRATION_ID).toBe("kitsu");
    expect(KITSU_IDENTITY_KEY).toBe("user");
    expect(KITSU_WIDGET_IDS).toEqual(["kitsu-user", "kitsu-library"]);
    expect(KITSU_WIDGET_IDS).toHaveLength(2);
    expect(KITSU_DEFAULT_WIDGET_IDS).toEqual(["kitsu-user"]);
    expect(KITSU_DEFAULT_WIDGET_IDS).not.toContain("kitsu-library");
    expect(KITSU_WIDGET_INTEGRATIONS["kitsu-user"]).toEqual(["kitsu"]);
    expect(KITSU_WIDGET_INTEGRATIONS["kitsu-library"]).toEqual(["kitsu"]);
    expect(KITSU_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(KITSU_USER_AGENT).toBe("profile-bits");
    expect(KITSU_ACCEPT).toBe("application/vnd.api+json");
    expect(KITSU_USERS_URL).toBe("https://kitsu.io/api/edge/users");
    expect(KITSU_TIMEOUT_MS).toBe(10_000);
    expect(KITSU_MAX_BYTES).toBe(1_048_576);
    expect(KITSU_REDIRECT).toBe("error");
    expect(KITSU_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(KitsuPluginConfigSchema.parse({ user: "josh" })).toEqual({
      user: "josh",
    });
    const parsed = KitsuPluginConfigSchema.parse({
      user: "josh",
      widgets: {
        "kitsu-user": {},
        "kitsu-library": { filename: "library", animate: true },
      },
    });
    expect(parsed.widgets?.["kitsu-user"]).toEqual({
      filename: "kitsu-user",
      animate: false,
    });
    expect(parsed.widgets?.["kitsu-library"]).toEqual({
      filename: "library",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(KitsuPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(KitsuPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(KitsuPluginConfigSchema.safeParse({ user: "" }).success).toBe(false);
    expect(
      KitsuPluginConfigSchema.safeParse({ user: "josh", token: "x" }).success,
    ).toBe(false);
    expect(
      KitsuPluginConfigSchema.safeParse({
        user: "josh",
        widgets: ["kitsu-user"],
      }).success,
    ).toBe(false);
    expect(KitsuWidgetsConfigSchema.safeParse(["kitsu-user"]).success).toBe(
      false,
    );
    expect(
      KitsuPluginConfigSchema.safeParse({
        user: "josh",
        widgets: { "kitsu-user": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(join(catalogDir, "kitsu.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
