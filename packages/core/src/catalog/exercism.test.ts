import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  EXERCISM_ACCEPT,
  EXERCISM_AUTH,
  EXERCISM_DEFAULT_WIDGET_IDS,
  EXERCISM_FAIL_WIDGET_STATUSES,
  EXERCISM_IDENTITY_KEY,
  EXERCISM_INTEGRATION_ID,
  EXERCISM_MAX_BYTES,
  EXERCISM_MISSING_TOKEN_OUTCOME,
  EXERCISM_PLUGIN_ID,
  EXERCISM_PROFILE_URL,
  EXERCISM_REDIRECT,
  EXERCISM_TIMEOUT_MS,
  EXERCISM_USER_AGENT,
  EXERCISM_WIDGET_IDS,
  EXERCISM_WIDGET_INTEGRATIONS,
  ExercismPluginConfigSchema,
  ExercismWidgetsConfigSchema,
} from "./exercism.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("exercism catalog", () => {
  it("registers auth none, exercism-profile default, and the exercism integration", () => {
    expect(EXERCISM_PLUGIN_ID).toBe("exercism");
    expect(EXERCISM_AUTH).toBe("none");
    expect(EXERCISM_INTEGRATION_ID).toBe("exercism");
    expect(EXERCISM_IDENTITY_KEY).toBe("user");
    expect(EXERCISM_WIDGET_IDS).toEqual([
      "exercism-profile",
      "exercism-tracks",
    ]);
    expect(EXERCISM_WIDGET_IDS).toHaveLength(2);
    expect(EXERCISM_DEFAULT_WIDGET_IDS).toEqual(["exercism-profile"]);
    expect(EXERCISM_DEFAULT_WIDGET_IDS).not.toContain("exercism-tracks");
    expect(EXERCISM_WIDGET_INTEGRATIONS["exercism-profile"]).toEqual([
      "exercism",
    ]);
    expect(EXERCISM_WIDGET_INTEGRATIONS["exercism-tracks"]).toEqual([
      "exercism",
    ]);
    expect(EXERCISM_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(EXERCISM_USER_AGENT).toBe("profile-bits");
    expect(EXERCISM_ACCEPT).toBe("application/json");
    expect(EXERCISM_PROFILE_URL).toBe("https://exercism.org/api/v2/profiles/");
    expect(EXERCISM_TIMEOUT_MS).toBe(10_000);
    expect(EXERCISM_MAX_BYTES).toBe(1_048_576);
    expect(EXERCISM_REDIRECT).toBe("error");
    expect(EXERCISM_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(ExercismPluginConfigSchema.parse({ user: "iHiD" })).toEqual({
      user: "iHiD",
    });
    const parsed = ExercismPluginConfigSchema.parse({
      user: "iHiD",
      widgets: {
        "exercism-profile": {},
        "exercism-tracks": { filename: "tracks", animate: true },
      },
    });
    expect(parsed.widgets?.["exercism-profile"]).toEqual({
      filename: "exercism-profile",
      animate: false,
    });
    expect(parsed.widgets?.["exercism-tracks"]).toEqual({
      filename: "tracks",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(ExercismPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(ExercismPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(ExercismPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      ExercismPluginConfigSchema.safeParse({ user: "iHiD", token: "x" })
        .success,
    ).toBe(false);
    expect(
      ExercismPluginConfigSchema.safeParse({
        user: "iHiD",
        widgets: ["exercism-profile"],
      }).success,
    ).toBe(false);
    expect(
      ExercismWidgetsConfigSchema.safeParse(["exercism-profile"]).success,
    ).toBe(false);
    expect(
      ExercismPluginConfigSchema.safeParse({
        user: "iHiD",
        widgets: { "exercism-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(join(catalogDir, "exercism.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
