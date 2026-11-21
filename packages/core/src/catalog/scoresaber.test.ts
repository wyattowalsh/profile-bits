import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SCORESABER_ACCEPT,
  SCORESABER_AUTH,
  SCORESABER_DEFAULT_WIDGET_IDS,
  SCORESABER_FAIL_WIDGET_STATUSES,
  SCORESABER_IDENTITY_KEY,
  SCORESABER_INTEGRATION_ID,
  SCORESABER_MAX_BYTES,
  SCORESABER_MISSING_TOKEN_OUTCOME,
  SCORESABER_PLAYER_URL,
  SCORESABER_PLUGIN_ID,
  SCORESABER_REDIRECT,
  SCORESABER_TIMEOUT_MS,
  SCORESABER_USER_AGENT,
  SCORESABER_WIDGET_IDS,
  SCORESABER_WIDGET_INTEGRATIONS,
  ScoresaberPluginConfigSchema,
  ScoresaberWidgetsConfigSchema,
} from "./scoresaber.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("scoresaber catalog", () => {
  it("registers auth none, scoresaber-player default, and the scoresaber integration", () => {
    expect(SCORESABER_PLUGIN_ID).toBe("scoresaber");
    expect(SCORESABER_AUTH).toBe("none");
    expect(SCORESABER_INTEGRATION_ID).toBe("scoresaber");
    expect(SCORESABER_IDENTITY_KEY).toBe("id");
    expect(SCORESABER_WIDGET_IDS).toEqual([
      "scoresaber-player",
      "scoresaber-scores",
    ]);
    expect(SCORESABER_WIDGET_IDS).toHaveLength(2);
    expect(SCORESABER_DEFAULT_WIDGET_IDS).toEqual(["scoresaber-player"]);
    expect(SCORESABER_DEFAULT_WIDGET_IDS).not.toContain("scoresaber-scores");
    expect(SCORESABER_WIDGET_INTEGRATIONS["scoresaber-player"]).toEqual([
      "scoresaber",
    ]);
    expect(SCORESABER_WIDGET_INTEGRATIONS["scoresaber-scores"]).toEqual([
      "scoresaber",
    ]);
    expect(SCORESABER_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(SCORESABER_USER_AGENT).toBe("profile-bits");
    expect(SCORESABER_ACCEPT).toBe("application/json");
    expect(SCORESABER_PLAYER_URL).toBe("https://scoresaber.com/api/player/");
    expect(SCORESABER_TIMEOUT_MS).toBe(10_000);
    expect(SCORESABER_MAX_BYTES).toBe(1_048_576);
    expect(SCORESABER_REDIRECT).toBe("error");
    expect(SCORESABER_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    expect(ScoresaberPluginConfigSchema.parse({ id: "123" })).toEqual({
      id: "123",
    });
    const parsed = ScoresaberPluginConfigSchema.parse({
      id: "123",
      widgets: {
        "scoresaber-player": {},
        "scoresaber-scores": { filename: "scores", animate: true },
      },
    });
    expect(parsed.widgets?.["scoresaber-player"]).toEqual({
      filename: "scoresaber-player",
      animate: false,
    });
    expect(parsed.widgets?.["scoresaber-scores"]).toEqual({
      filename: "scores",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(ScoresaberPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(ScoresaberPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(ScoresaberPluginConfigSchema.safeParse({ id: "" }).success).toBe(
      false,
    );
    expect(
      ScoresaberPluginConfigSchema.safeParse({ id: "123", token: "x" }).success,
    ).toBe(false);
    expect(
      ScoresaberPluginConfigSchema.safeParse({
        id: "123",
        widgets: ["scoresaber-player"],
      }).success,
    ).toBe(false);
    expect(
      ScoresaberWidgetsConfigSchema.safeParse(["scoresaber-player"]).success,
    ).toBe(false);
    expect(
      ScoresaberPluginConfigSchema.safeParse({
        id: "123",
        widgets: { "scoresaber-player": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "scoresaber.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
