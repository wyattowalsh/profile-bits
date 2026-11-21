import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  RUBYGEMS_AUTH,
  RUBYGEMS_DEFAULT_WIDGET_IDS,
  RUBYGEMS_FAIL_WIDGET_STATUSES,
  RUBYGEMS_IDENTITY_KEY,
  RUBYGEMS_INTEGRATION_ID,
  RUBYGEMS_MAX_BYTES,
  RUBYGEMS_MISSING_TOKEN_OUTCOME,
  RUBYGEMS_ORIGIN,
  RUBYGEMS_PLUGIN_ID,
  RUBYGEMS_REDIRECT,
  RUBYGEMS_TIMEOUT_MS,
  RUBYGEMS_USER_AGENT,
  RUBYGEMS_WIDGET_IDS,
  RUBYGEMS_WIDGET_INTEGRATIONS,
  RUBYGEMS_GEMS_PREFIX,
  RubygemsPluginConfigSchema,
  RubygemsWidgetsConfigSchema,
} from "./rubygems.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("rubygems catalog", () => {
  it("registers auth none, the pinned origin, and rubygems-gem as the default", () => {
    expect(RUBYGEMS_PLUGIN_ID).toBe("rubygems");
    expect(RUBYGEMS_AUTH).toBe("none");
    expect(RUBYGEMS_INTEGRATION_ID).toBe("rubygems");
    expect(RUBYGEMS_IDENTITY_KEY).toBe("package");
    expect(RUBYGEMS_WIDGET_IDS).toEqual([
      "rubygems-gem",
      "rubygems-downloads",
    ]);
    expect(RUBYGEMS_WIDGET_IDS).toHaveLength(2);
    expect(RUBYGEMS_DEFAULT_WIDGET_IDS).toEqual(["rubygems-gem"]);
    expect(RUBYGEMS_DEFAULT_WIDGET_IDS).not.toContain("rubygems-downloads");
    expect(RUBYGEMS_WIDGET_INTEGRATIONS["rubygems-gem"]).toEqual([
      "rubygems",
    ]);
    expect(RUBYGEMS_WIDGET_INTEGRATIONS["rubygems-downloads"]).toEqual([
      "rubygems",
    ]);
    expect(RUBYGEMS_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(RUBYGEMS_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(RUBYGEMS_ORIGIN).toBe("https://rubygems.org");
    expect(RUBYGEMS_GEMS_PREFIX).toBe("/api/v1/gems/");
    expect(RUBYGEMS_USER_AGENT).toBe("profile-bits");
    expect(RUBYGEMS_TIMEOUT_MS).toBe(10_000);
    expect(RUBYGEMS_MAX_BYTES).toBe(1_048_576);
    expect(RUBYGEMS_REDIRECT).toBe("error");
    expect(RUBYGEMS_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = RubygemsPluginConfigSchema.parse({
      package: "rails",
    });
    expect(identityOnly).toEqual({
      package: "rails",
    });
    const parsed = RubygemsPluginConfigSchema.parse({
      package: "rails",
      widgets: {
        "rubygems-gem": {},
        "rubygems-downloads": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["rubygems-gem"]).toEqual({
      filename: "rubygems-gem",
      animate: false,
    });
    expect(parsed.widgets?.["rubygems-downloads"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(RubygemsPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(RubygemsPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        widgets: ["rubygems-gem"],
      }).success,
    ).toBe(false);
    expect(
      RubygemsWidgetsConfigSchema.safeParse(["rubygems-gem"])
        .success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      RubygemsPluginConfigSchema.safeParse({
        package: "rails",
        widgets: { "rubygems-gem": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "rubygems.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
