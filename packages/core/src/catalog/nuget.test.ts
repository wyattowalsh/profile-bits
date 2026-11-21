import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  NUGET_AUTH,
  NUGET_DEFAULT_WIDGET_IDS,
  NUGET_FAIL_WIDGET_STATUSES,
  NUGET_IDENTITY_KEY,
  NUGET_INTEGRATION_ID,
  NUGET_MAX_BYTES,
  NUGET_MISSING_TOKEN_OUTCOME,
  NUGET_ORIGIN,
  NUGET_PLUGIN_ID,
  NUGET_REDIRECT,
  NUGET_TIMEOUT_MS,
  NUGET_USER_AGENT,
  NUGET_WIDGET_IDS,
  NUGET_WIDGET_INTEGRATIONS,
  NUGET_QUERY_PATH,
  NugetPluginConfigSchema,
  NugetWidgetsConfigSchema,
} from "./nuget.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("nuget catalog", () => {
  it("registers auth none, the pinned origin, and nuget-package as the default", () => {
    expect(NUGET_PLUGIN_ID).toBe("nuget");
    expect(NUGET_AUTH).toBe("none");
    expect(NUGET_INTEGRATION_ID).toBe("nuget");
    expect(NUGET_IDENTITY_KEY).toBe("package");
    expect(NUGET_WIDGET_IDS).toEqual([
      "nuget-package",
      "nuget-downloads",
    ]);
    expect(NUGET_WIDGET_IDS).toHaveLength(2);
    expect(NUGET_DEFAULT_WIDGET_IDS).toEqual(["nuget-package"]);
    expect(NUGET_DEFAULT_WIDGET_IDS).not.toContain("nuget-downloads");
    expect(NUGET_WIDGET_INTEGRATIONS["nuget-package"]).toEqual([
      "nuget",
    ]);
    expect(NUGET_WIDGET_INTEGRATIONS["nuget-downloads"]).toEqual([
      "nuget",
    ]);
    expect(NUGET_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(NUGET_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(NUGET_ORIGIN).toBe("https://azuresearch-usnc.nuget.org");
    expect(NUGET_QUERY_PATH).toBe("/query");
    expect(NUGET_USER_AGENT).toBe("profile-bits");
    expect(NUGET_TIMEOUT_MS).toBe(10_000);
    expect(NUGET_MAX_BYTES).toBe(1_048_576);
    expect(NUGET_REDIRECT).toBe("error");
    expect(NUGET_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = NugetPluginConfigSchema.parse({
      package: "Newtonsoft.Json",
    });
    expect(identityOnly).toEqual({
      package: "Newtonsoft.Json",
    });
    const parsed = NugetPluginConfigSchema.parse({
      package: "Newtonsoft.Json",
      widgets: {
        "nuget-package": {},
        "nuget-downloads": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["nuget-package"]).toEqual({
      filename: "nuget-package",
      animate: false,
    });
    expect(parsed.widgets?.["nuget-downloads"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(NugetPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(NugetPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        widgets: ["nuget-package"],
      }).success,
    ).toBe(false);
    expect(
      NugetWidgetsConfigSchema.safeParse(["nuget-package"])
        .success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      NugetPluginConfigSchema.safeParse({
        package: "Newtonsoft.Json",
        widgets: { "nuget-package": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "nuget.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
