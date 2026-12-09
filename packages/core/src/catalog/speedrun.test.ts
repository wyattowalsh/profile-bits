import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SPEEDRUN_ACCEPT,
  SPEEDRUN_AUTH,
  SPEEDRUN_DEFAULT_WIDGET_IDS,
  SPEEDRUN_FAIL_WIDGET_STATUSES,
  SPEEDRUN_IDENTITY_KEY,
  SPEEDRUN_INTEGRATION_ID,
  SPEEDRUN_MAX_BYTES,
  SPEEDRUN_MISSING_TOKEN_OUTCOME,
  SPEEDRUN_PLUGIN_ID,
  SPEEDRUN_REDIRECT,
  SPEEDRUN_TIMEOUT_MS,
  SPEEDRUN_USER_AGENT,
  SPEEDRUN_USERS_URL,
  SPEEDRUN_WIDGET_IDS,
  SPEEDRUN_WIDGET_INTEGRATIONS,
  SpeedrunPluginConfigSchema,
  SpeedrunWidgetsConfigSchema,
} from "./speedrun.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("speedrun catalog", () => {
  it("registers auth none, speedrun-user default, and the speedrun integration", () => {
    expect(SPEEDRUN_PLUGIN_ID).toBe("speedrun");
    expect(SPEEDRUN_AUTH).toBe("none");
    expect(SPEEDRUN_INTEGRATION_ID).toBe("speedrun");
    expect(SPEEDRUN_IDENTITY_KEY).toBe("user");
    expect(SPEEDRUN_WIDGET_IDS).toEqual(["speedrun-user", "speedrun-pbs"]);
    expect(SPEEDRUN_WIDGET_IDS).toHaveLength(2);
    expect(SPEEDRUN_DEFAULT_WIDGET_IDS).toEqual(["speedrun-user"]);
    expect(SPEEDRUN_DEFAULT_WIDGET_IDS).not.toContain("speedrun-pbs");
    expect(SPEEDRUN_WIDGET_INTEGRATIONS["speedrun-user"]).toEqual(["speedrun"]);
    expect(SPEEDRUN_WIDGET_INTEGRATIONS["speedrun-pbs"]).toEqual(["speedrun"]);
    expect(SPEEDRUN_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(SPEEDRUN_USER_AGENT).toBe("profile-bits");
    expect(SPEEDRUN_ACCEPT).toBe("application/json");
    expect(SPEEDRUN_USERS_URL).toBe("https://www.speedrun.com/api/v1/users");
    expect(SPEEDRUN_TIMEOUT_MS).toBe(10_000);
    expect(SPEEDRUN_MAX_BYTES).toBe(1_048_576);
    expect(SPEEDRUN_REDIRECT).toBe("error");
    expect(SPEEDRUN_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(SpeedrunPluginConfigSchema.parse({ user: "zelda" })).toEqual({
      user: "zelda",
    });
    const parsed = SpeedrunPluginConfigSchema.parse({
      user: "zelda",
      widgets: {
        "speedrun-user": {},
        "speedrun-pbs": { filename: "pbs", animate: true },
      },
    });
    expect(parsed.widgets?.["speedrun-user"]).toEqual({
      filename: "speedrun-user",
      animate: false,
    });
    expect(parsed.widgets?.["speedrun-pbs"]).toEqual({
      filename: "pbs",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(SpeedrunPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(SpeedrunPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(SpeedrunPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      SpeedrunPluginConfigSchema.safeParse({ user: "zelda", token: "x" })
        .success,
    ).toBe(false);
    expect(
      SpeedrunPluginConfigSchema.safeParse({
        user: "zelda",
        widgets: ["speedrun-user"],
      }).success,
    ).toBe(false);
    expect(
      SpeedrunWidgetsConfigSchema.safeParse(["speedrun-user"]).success,
    ).toBe(false);
    expect(
      SpeedrunPluginConfigSchema.safeParse({
        user: "zelda",
        widgets: { "speedrun-user": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(join(catalogDir, "speedrun.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain(
      "https://www.speedrun.com/api/v1/users?lookup=",
    );
  });
});
