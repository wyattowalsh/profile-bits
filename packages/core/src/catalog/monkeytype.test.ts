import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MONKEYTYPE_ACCEPT,
  MONKEYTYPE_AUTH,
  MONKEYTYPE_DEFAULT_WIDGET_IDS,
  MONKEYTYPE_FAIL_WIDGET_STATUSES,
  MONKEYTYPE_IDENTITY_KEY,
  MONKEYTYPE_INTEGRATION_ID,
  MONKEYTYPE_MAX_BYTES,
  MONKEYTYPE_MISSING_TOKEN_OUTCOME,
  MONKEYTYPE_PLUGIN_ID,
  MONKEYTYPE_PROFILE_URL,
  MONKEYTYPE_REDIRECT,
  MONKEYTYPE_TIMEOUT_MS,
  MONKEYTYPE_USER_AGENT,
  MONKEYTYPE_WIDGET_IDS,
  MONKEYTYPE_WIDGET_INTEGRATIONS,
  MonkeytypePluginConfigSchema,
  MonkeytypeWidgetsConfigSchema,
} from "./monkeytype.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("monkeytype catalog", () => {
  it("registers auth none, monkeytype-profile default, and the monkeytype integration", () => {
    expect(MONKEYTYPE_PLUGIN_ID).toBe("monkeytype");
    expect(MONKEYTYPE_AUTH).toBe("none");
    expect(MONKEYTYPE_INTEGRATION_ID).toBe("monkeytype");
    expect(MONKEYTYPE_IDENTITY_KEY).toBe("user");
    expect(MONKEYTYPE_WIDGET_IDS).toEqual([
      "monkeytype-profile",
      "monkeytype-pbs",
    ]);
    expect(MONKEYTYPE_WIDGET_IDS).toHaveLength(2);
    expect(MONKEYTYPE_DEFAULT_WIDGET_IDS).toEqual(["monkeytype-profile"]);
    expect(MONKEYTYPE_DEFAULT_WIDGET_IDS).not.toContain("monkeytype-pbs");
    expect(MONKEYTYPE_WIDGET_INTEGRATIONS["monkeytype-profile"]).toEqual([
      "monkeytype",
    ]);
    expect(MONKEYTYPE_WIDGET_INTEGRATIONS["monkeytype-pbs"]).toEqual([
      "monkeytype",
    ]);
    expect(MONKEYTYPE_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(MONKEYTYPE_USER_AGENT).toBe("profile-bits");
    expect(MONKEYTYPE_ACCEPT).toBe("application/json");
    expect(MONKEYTYPE_PROFILE_URL).toBe("https://api.monkeytype.com/users/");
    expect(MONKEYTYPE_TIMEOUT_MS).toBe(10_000);
    expect(MONKEYTYPE_MAX_BYTES).toBe(1_048_576);
    expect(MONKEYTYPE_REDIRECT).toBe("error");
    expect(MONKEYTYPE_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(MonkeytypePluginConfigSchema.parse({ user: "typer" })).toEqual({
      user: "typer",
    });
    const parsed = MonkeytypePluginConfigSchema.parse({
      user: "typer",
      widgets: {
        "monkeytype-profile": {},
        "monkeytype-pbs": { filename: "pbs", animate: true },
      },
    });
    expect(parsed.widgets?.["monkeytype-profile"]).toEqual({
      filename: "monkeytype-profile",
      animate: false,
    });
    expect(parsed.widgets?.["monkeytype-pbs"]).toEqual({
      filename: "pbs",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(MonkeytypePluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(MonkeytypePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(MonkeytypePluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      MonkeytypePluginConfigSchema.safeParse({ user: "typer", token: "x" })
        .success,
    ).toBe(false);
    expect(
      MonkeytypePluginConfigSchema.safeParse({
        user: "typer",
        widgets: ["monkeytype-profile"],
      }).success,
    ).toBe(false);
    expect(
      MonkeytypeWidgetsConfigSchema.safeParse(["monkeytype-profile"]).success,
    ).toBe(false);
    expect(
      MonkeytypePluginConfigSchema.safeParse({
        user: "typer",
        widgets: { "monkeytype-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "monkeytype.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
