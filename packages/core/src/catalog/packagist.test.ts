import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PACKAGIST_AUTH,
  PACKAGIST_DEFAULT_WIDGET_IDS,
  PACKAGIST_FAIL_WIDGET_STATUSES,
  PACKAGIST_IDENTITY_KEY,
  PACKAGIST_INTEGRATION_ID,
  PACKAGIST_MAX_BYTES,
  PACKAGIST_MISSING_TOKEN_OUTCOME,
  PACKAGIST_ORIGIN,
  PACKAGIST_PACKAGE_PREFIX,
  PACKAGIST_PLUGIN_ID,
  PACKAGIST_REDIRECT,
  PACKAGIST_TIMEOUT_MS,
  PACKAGIST_USER_AGENT,
  PACKAGIST_WIDGET_IDS,
  PACKAGIST_WIDGET_INTEGRATIONS,
  PackagistPluginConfigSchema,
  PackagistWidgetsConfigSchema,
} from "./packagist.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("packagist catalog", () => {
  it("registers auth none, the pinned origin, and packagist-package as the default", () => {
    expect(PACKAGIST_PLUGIN_ID).toBe("packagist");
    expect(PACKAGIST_AUTH).toBe("none");
    expect(PACKAGIST_INTEGRATION_ID).toBe("packagist");
    expect(PACKAGIST_IDENTITY_KEY).toBe("package");
    expect(PACKAGIST_WIDGET_IDS).toEqual([
      "packagist-package",
      "packagist-downloads",
    ]);
    expect(PACKAGIST_WIDGET_IDS).toHaveLength(2);
    expect(PACKAGIST_DEFAULT_WIDGET_IDS).toEqual(["packagist-package"]);
    expect(PACKAGIST_DEFAULT_WIDGET_IDS).not.toContain("packagist-downloads");
    expect(PACKAGIST_WIDGET_INTEGRATIONS["packagist-package"]).toEqual([
      "packagist",
    ]);
    expect(PACKAGIST_WIDGET_INTEGRATIONS["packagist-downloads"]).toEqual([
      "packagist",
    ]);
    expect(PACKAGIST_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(PACKAGIST_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(PACKAGIST_ORIGIN).toBe("https://repo.packagist.org");
    expect(PACKAGIST_PACKAGE_PREFIX).toBe("/p2/");
    expect(PACKAGIST_USER_AGENT).toBe("profile-bits");
    expect(PACKAGIST_TIMEOUT_MS).toBe(10_000);
    expect(PACKAGIST_MAX_BYTES).toBe(1_048_576);
    expect(PACKAGIST_REDIRECT).toBe("error");
    expect(PACKAGIST_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = PackagistPluginConfigSchema.parse({
      package: "monolog/monolog",
    });
    expect(identityOnly).toEqual({
      package: "monolog/monolog",
    });
    const parsed = PackagistPluginConfigSchema.parse({
      package: "monolog/monolog",
      widgets: {
        "packagist-package": {},
        "packagist-downloads": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["packagist-package"]).toEqual({
      filename: "packagist-package",
      animate: false,
    });
    expect(parsed.widgets?.["packagist-downloads"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(PackagistPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(PackagistPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(PackagistPluginConfigSchema.safeParse({ package: "" }).success).toBe(
      false,
    );
    expect(
      PackagistPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        widgets: ["packagist-package"],
      }).success,
    ).toBe(false);
    expect(
      PackagistWidgetsConfigSchema.safeParse(["packagist-package"]).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      PackagistPluginConfigSchema.safeParse({
        package: "monolog/monolog",
        widgets: { "packagist-package": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "packagist.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
