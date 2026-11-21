import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MODRINTH_AUTH,
  MODRINTH_DEFAULT_WIDGET_IDS,
  MODRINTH_FAIL_WIDGET_STATUSES,
  MODRINTH_IDENTITY_KEY,
  MODRINTH_INTEGRATION_ID,
  MODRINTH_MAX_BYTES,
  MODRINTH_MISSING_TOKEN_OUTCOME,
  MODRINTH_ORIGIN,
  MODRINTH_PLUGIN_ID,
  MODRINTH_REDIRECT,
  MODRINTH_TIMEOUT_MS,
  MODRINTH_USER_AGENT,
  MODRINTH_WIDGET_IDS,
  MODRINTH_WIDGET_INTEGRATIONS,
  MODRINTH_PROJECT_PREFIX,
  ModrinthPluginConfigSchema,
  ModrinthWidgetsConfigSchema,
} from "./modrinth.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("modrinth catalog", () => {
  it("registers auth none, the pinned origin, and modrinth-project as the default", () => {
    expect(MODRINTH_PLUGIN_ID).toBe("modrinth");
    expect(MODRINTH_AUTH).toBe("none");
    expect(MODRINTH_INTEGRATION_ID).toBe("modrinth");
    expect(MODRINTH_IDENTITY_KEY).toBe("package");
    expect(MODRINTH_WIDGET_IDS).toEqual([
      "modrinth-project",
      "modrinth-versions",
    ]);
    expect(MODRINTH_WIDGET_IDS).toHaveLength(2);
    expect(MODRINTH_DEFAULT_WIDGET_IDS).toEqual(["modrinth-project"]);
    expect(MODRINTH_DEFAULT_WIDGET_IDS).not.toContain("modrinth-versions");
    expect(MODRINTH_WIDGET_INTEGRATIONS["modrinth-project"]).toEqual([
      "modrinth",
    ]);
    expect(MODRINTH_WIDGET_INTEGRATIONS["modrinth-versions"]).toEqual([
      "modrinth",
    ]);
    expect(MODRINTH_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(MODRINTH_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(MODRINTH_ORIGIN).toBe("https://api.modrinth.com");
    expect(MODRINTH_PROJECT_PREFIX).toBe("/v2/project/");
    expect(MODRINTH_USER_AGENT).toBe("profile-bits");
    expect(MODRINTH_TIMEOUT_MS).toBe(10_000);
    expect(MODRINTH_MAX_BYTES).toBe(1_048_576);
    expect(MODRINTH_REDIRECT).toBe("error");
    expect(MODRINTH_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = ModrinthPluginConfigSchema.parse({
      package: "sodium",
    });
    expect(identityOnly).toEqual({
      package: "sodium",
    });
    const parsed = ModrinthPluginConfigSchema.parse({
      package: "sodium",
      widgets: {
        "modrinth-project": {},
        "modrinth-versions": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["modrinth-project"]).toEqual({
      filename: "modrinth-project",
      animate: false,
    });
    expect(parsed.widgets?.["modrinth-versions"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(ModrinthPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(ModrinthPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        widgets: ["modrinth-project"],
      }).success,
    ).toBe(false);
    expect(
      ModrinthWidgetsConfigSchema.safeParse(["modrinth-project"])
        .success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      ModrinthPluginConfigSchema.safeParse({
        package: "sodium",
        widgets: { "modrinth-project": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "modrinth.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
