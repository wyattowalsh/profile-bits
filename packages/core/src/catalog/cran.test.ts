import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CRAN_AUTH,
  CRAN_DEFAULT_WIDGET_IDS,
  CRAN_FAIL_WIDGET_STATUSES,
  CRAN_IDENTITY_KEY,
  CRAN_INTEGRATION_ID,
  CRAN_MAX_BYTES,
  CRAN_MISSING_TOKEN_OUTCOME,
  CRAN_ORIGIN,
  CRAN_PLUGIN_ID,
  CRAN_REDIRECT,
  CRAN_TIMEOUT_MS,
  CRAN_USER_AGENT,
  CRAN_WIDGET_IDS,
  CRAN_WIDGET_INTEGRATIONS,
  CRAN_TOTAL_PREFIX,
  CranPluginConfigSchema,
  CranWidgetsConfigSchema,
} from "./cran.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("cran catalog", () => {
  it("registers auth none, the pinned origin, and cran-package as the default", () => {
    expect(CRAN_PLUGIN_ID).toBe("cran");
    expect(CRAN_AUTH).toBe("none");
    expect(CRAN_INTEGRATION_ID).toBe("cran");
    expect(CRAN_IDENTITY_KEY).toBe("package");
    expect(CRAN_WIDGET_IDS).toEqual([
      "cran-package",
      "cran-downloads",
    ]);
    expect(CRAN_WIDGET_IDS).toHaveLength(2);
    expect(CRAN_DEFAULT_WIDGET_IDS).toEqual(["cran-package"]);
    expect(CRAN_DEFAULT_WIDGET_IDS).not.toContain("cran-downloads");
    expect(CRAN_WIDGET_INTEGRATIONS["cran-package"]).toEqual([
      "cran",
    ]);
    expect(CRAN_WIDGET_INTEGRATIONS["cran-downloads"]).toEqual([
      "cran",
    ]);
    expect(CRAN_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(CRAN_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(CRAN_ORIGIN).toBe("https://cranlogs.r-pkg.org");
    expect(CRAN_TOTAL_PREFIX).toBe("/downloads/total/last-month/");
    expect(CRAN_USER_AGENT).toBe("profile-bits");
    expect(CRAN_TIMEOUT_MS).toBe(10_000);
    expect(CRAN_MAX_BYTES).toBe(1_048_576);
    expect(CRAN_REDIRECT).toBe("error");
    expect(CRAN_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = CranPluginConfigSchema.parse({
      package: "ggplot2",
    });
    expect(identityOnly).toEqual({
      package: "ggplot2",
    });
    const parsed = CranPluginConfigSchema.parse({
      package: "ggplot2",
      widgets: {
        "cran-package": {},
        "cran-downloads": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["cran-package"]).toEqual({
      filename: "cran-package",
      animate: false,
    });
    expect(parsed.widgets?.["cran-downloads"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(CranPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(CranPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        widgets: ["cran-package"],
      }).success,
    ).toBe(false);
    expect(
      CranWidgetsConfigSchema.safeParse(["cran-package"])
        .success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      CranPluginConfigSchema.safeParse({
        package: "ggplot2",
        widgets: { "cran-package": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "cran.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
