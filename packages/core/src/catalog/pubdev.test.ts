import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PUBDEV_AUTH,
  PUBDEV_DEFAULT_WIDGET_IDS,
  PUBDEV_FAIL_WIDGET_STATUSES,
  PUBDEV_IDENTITY_KEY,
  PUBDEV_INTEGRATION_ID,
  PUBDEV_MAX_BYTES,
  PUBDEV_MISSING_TOKEN_OUTCOME,
  PUBDEV_ORIGIN,
  PUBDEV_PLUGIN_ID,
  PUBDEV_REDIRECT,
  PUBDEV_TIMEOUT_MS,
  PUBDEV_USER_AGENT,
  PUBDEV_WIDGET_IDS,
  PUBDEV_WIDGET_INTEGRATIONS,
  PUBDEV_PACKAGE_PREFIX,
  PUBDEV_SCORE_SUFFIX,
  PubdevPluginConfigSchema,
  PubdevWidgetsConfigSchema,
} from "./pubdev.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("pubdev catalog", () => {
  it("registers auth none, the pinned origin, and pub-package as the default", () => {
    expect(PUBDEV_PLUGIN_ID).toBe("pubdev");
    expect(PUBDEV_AUTH).toBe("none");
    expect(PUBDEV_INTEGRATION_ID).toBe("pubdev");
    expect(PUBDEV_IDENTITY_KEY).toBe("package");
    expect(PUBDEV_WIDGET_IDS).toEqual([
      "pub-package",
      "pub-score",
    ]);
    expect(PUBDEV_WIDGET_IDS).toHaveLength(2);
    expect(PUBDEV_DEFAULT_WIDGET_IDS).toEqual(["pub-package"]);
    expect(PUBDEV_DEFAULT_WIDGET_IDS).not.toContain("pub-score");
    expect(PUBDEV_WIDGET_INTEGRATIONS["pub-package"]).toEqual([
      "pubdev",
    ]);
    expect(PUBDEV_WIDGET_INTEGRATIONS["pub-score"]).toEqual([
      "pubdev",
    ]);
    expect(PUBDEV_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(PUBDEV_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(PUBDEV_ORIGIN).toBe("https://pub.dev");
    expect(PUBDEV_PACKAGE_PREFIX).toBe("/api/packages/");
    expect(PUBDEV_SCORE_SUFFIX).toBe("/score");
    expect(PUBDEV_USER_AGENT).toBe("profile-bits");
    expect(PUBDEV_TIMEOUT_MS).toBe(10_000);
    expect(PUBDEV_MAX_BYTES).toBe(1_048_576);
    expect(PUBDEV_REDIRECT).toBe("error");
    expect(PUBDEV_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses package and applies widget filename and animate defaults", () => {
    const identityOnly = PubdevPluginConfigSchema.parse({
      package: "http",
    });
    expect(identityOnly).toEqual({
      package: "http",
    });
    const parsed = PubdevPluginConfigSchema.parse({
      package: "http",
      widgets: {
        "pub-package": {},
        "pub-score": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["pub-package"]).toEqual({
      filename: "pub-package",
      animate: false,
    });
    expect(parsed.widgets?.["pub-score"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(PubdevPluginConfigSchema.shape)).toEqual([
      "package",
      "widgets",
    ]);
    expect(PubdevPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({ package: "" }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({ package: "   " }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        widgets: ["pub-package"],
      }).success,
    ).toBe(false);
    expect(
      PubdevWidgetsConfigSchema.safeParse(["pub-package"])
        .success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      PubdevPluginConfigSchema.safeParse({
        package: "http",
        widgets: { "pub-package": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "pubdev.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
