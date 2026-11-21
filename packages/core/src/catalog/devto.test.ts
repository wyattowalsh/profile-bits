import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEVTO_AUTH,
  DEVTO_DEFAULT_WIDGET_IDS,
  DEVTO_INTEGRATION_ID,
  DEVTO_MISSING_TOKEN_OUTCOME,
  DEVTO_WIDGET_IDS,
  DEVTO_WIDGET_INTEGRATIONS,
  DevtoPluginConfigSchema,
} from "./devto.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("devto catalog", () => {
  it("registers auth none, devto-articles default, and the devto integration", () => {
    expect(DEVTO_AUTH).toBe("none");
    expect(DEVTO_INTEGRATION_ID).toBe("devto");
    expect(DEVTO_WIDGET_IDS).toEqual(["devto-articles", "devto-reactions"]);
    expect(DEVTO_DEFAULT_WIDGET_IDS).toEqual(["devto-articles"]);
    expect(DEVTO_DEFAULT_WIDGET_IDS).not.toContain("devto-reactions");
    expect(DEVTO_WIDGET_INTEGRATIONS["devto-articles"]).toEqual(["devto"]);
    expect(DEVTO_WIDGET_INTEGRATIONS["devto-reactions"]).toEqual(["devto"]);
    expect(DEVTO_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(DEVTO_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(Object.keys(DevtoPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = DevtoPluginConfigSchema.parse({ user: "ben" });
    expect(userOnly).toEqual({ user: "ben" });

    const parsed = DevtoPluginConfigSchema.parse({
      user: "ben",
      widgets: {
        "devto-articles": {},
        "devto-reactions": { filename: "reactions", animate: true },
      },
    });
    expect(parsed.widgets?.["devto-articles"]).toEqual({
      filename: "devto-articles",
      animate: false,
    });
    expect(parsed.widgets?.["devto-reactions"]).toEqual({
      filename: "reactions",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, and unknown widget options", () => {
    expect(DevtoPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(DevtoPluginConfigSchema.safeParse({ user: "" }).success).toBe(false);
    expect(
      DevtoPluginConfigSchema.safeParse({ user: "ben", token: "x" }).success,
    ).toBe(false);
    expect(
      DevtoPluginConfigSchema.safeParse({
        user: "ben",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      DevtoPluginConfigSchema.safeParse({
        user: "ben",
        widgets: { "devto-articles": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the schema from the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "devto.ts"), "utf8");
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(typesSource).toContain("DevtoPluginConfigSchema");
    expect(typesSource).toContain("catalog/devto");
  });
});
