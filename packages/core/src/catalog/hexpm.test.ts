import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HEXPM_AUTH,
  HEXPM_DEFAULT_WIDGET_IDS,
  HEXPM_FAIL_WIDGET_STATUSES,
  HEXPM_IDENTITY_KEY,
  HEXPM_INTEGRATION_ID,
  HEXPM_MAX_BYTES,
  HEXPM_MISSING_TOKEN_OUTCOME,
  HEXPM_ORIGIN,
  HEXPM_PLUGIN_ID,
  HEXPM_REDIRECT,
  HEXPM_TIMEOUT_MS,
  HEXPM_USER_AGENT,
  HEXPM_WIDGET_IDS,
  HEXPM_WIDGET_INTEGRATIONS,
  HEXPM_PACKAGE_PREFIX,
  HexpmPluginConfigSchema,
  HexpmWidgetsConfigSchema,
} from "./hexpm.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("hexpm catalog", () => {
  it("registers auth none, the pinned origin, and hex-package as the default", () => {
    expect(HEXPM_PLUGIN_ID).toBe("hexpm");
    expect(HEXPM_AUTH).toBe("none");
    expect(HEXPM_INTEGRATION_ID).toBe("hexpm");
    expect(HEXPM_IDENTITY_KEY).toBe("package");
    expect(HEXPM_WIDGET_IDS).toEqual([
      "hex-package",
      "hex-downloads",
    ]);
    expect(HEXPM_WIDGET_IDS).toHaveLength(2);
    expect(HEXPM_DEFAULT_WIDGET_IDS).toEqual(["hex-package"]);
    expect(HEXPM_DEFAULT_WIDGET_IDS).not.toContain("hex-downloads");
    expect(HEXPM_WIDGET_INTEGRATIONS["hex-package"]).toEqual([
      "hexpm",
    ]);
    expect(HEXPM_WIDGET_INTEGRATIONS["hex-downloads"]).toEqual([
      "hexpm",
    ]);
    expect(HEXPM_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(HEXPM_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(HEXPM_ORIGIN).toBe("https://hex.pm");
    expect(HEXPM_PACKAGE_PREFIX).toBe("/api/packages/");
    expect(HEXPM_USER_AGENT).toBe("profile-bits");
    expect(HEXPM_TIMEOUT_MS).toBe(10_000);
    expect(HEXPM_MAX_BYTES).toBe(1_048_576);
    expect(HEXPM_REDIRECT).toBe("error");
    expect(HEXPM_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = HexpmPluginConfigSchema.parse({
      package: "phoenix",
    });
    expect(identityOnly).toEqual({
      package: "phoenix",
    });
    const parsed = HexpmPluginConfigSchema.parse({
      package: "phoenix",
      widgets: {
        "hex-package": {},
        "hex-downloads": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["hex-package"]).toEqual({
      filename: "hex-package",
      animate: false,
    });
    expect(parsed.widgets?.["hex-downloads"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(HexpmPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(HexpmPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        widgets: ["hex-package"],
      }).success,
    ).toBe(false);
    expect(
      HexpmWidgetsConfigSchema.safeParse(["hex-package"])
        .success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      HexpmPluginConfigSchema.safeParse({
        package: "phoenix",
        widgets: { "hex-package": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "hexpm.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
