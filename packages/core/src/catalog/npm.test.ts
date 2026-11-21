import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  NPM_AUTH,
  NPM_IDENTITY_KEY,
  NPM_INTEGRATION_ID,
  NPM_PACK_DEFAULT_WIDGETS,
  NPM_PLUGIN_ID,
  NPM_WIDGET_IDS,
  NPM_WIDGET_INTEGRATIONS,
  NpmPluginConfigSchema,
} from "./npm.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("npm catalog", () => {
  it("declares auth none and identity package", () => {
    expect(NPM_PLUGIN_ID).toBe("npm");
    expect(NPM_INTEGRATION_ID).toBe("npm");
    expect(NPM_AUTH).toBe("none");
    expect(NPM_IDENTITY_KEY).toBe("package");
    expect(NPM_IDENTITY_KEY).not.toBe("user");
  });

  it("defaults the pack to npm-downloads on the npm integration", () => {
    expect(NPM_WIDGET_IDS).toEqual(["npm-downloads", "npm-package"]);
    expect(NPM_PACK_DEFAULT_WIDGETS).toEqual(["npm-downloads"]);
    expect(NPM_PACK_DEFAULT_WIDGETS).not.toContain("npm-package");
    expect(NPM_WIDGET_INTEGRATIONS["npm-downloads"]).toEqual(["npm"]);
    expect(NPM_WIDGET_INTEGRATIONS["npm-package"]).toEqual(["npm"]);
  });

  it("requires package and applies widget filename and animate defaults", () => {
    expect(NpmPluginConfigSchema.parse({ package: "react" })).toEqual({
      package: "react",
    });
    expect(NpmPluginConfigSchema.parse({ package: "@types/node" })).toEqual({
      package: "@types/node",
    });
    const parsed = NpmPluginConfigSchema.parse({
      package: "react",
      widgets: {
        "npm-downloads": {},
        "npm-package": { filename: "package", animate: true },
      },
    });
    expect(parsed.widgets?.["npm-downloads"]).toEqual({
      filename: "npm-downloads",
      animate: false,
    });
    expect(parsed.widgets?.["npm-package"]).toEqual({
      filename: "package",
      animate: true,
    });
    expect(parsed).not.toHaveProperty("user");
  });

  it("rejects user, an array of widget ids, an empty package, and extra keys", () => {
    expect(NpmPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(NpmPluginConfigSchema.safeParse({ package: "" }).success).toBe(
      false,
    );
    expect(NpmPluginConfigSchema.safeParse({ package: "   " }).success).toBe(
      false,
    );
    expect(NpmPluginConfigSchema.safeParse({ package: 1 }).success).toBe(false);
    expect(NpmPluginConfigSchema.safeParse({ user: "react" }).success).toBe(
      false,
    );
    expect(
      NpmPluginConfigSchema.safeParse({ package: "react", user: "octo" })
        .success,
    ).toBe(false);
    expect(
      NpmPluginConfigSchema.safeParse({ package: "react", token: "x" }).success,
    ).toBe(false);
    expect(
      NpmPluginConfigSchema.safeParse({
        package: "react",
        widgets: ["npm-downloads"],
      }).success,
    ).toBe(false);
    expect(
      NpmPluginConfigSchema.safeParse({
        package: "react",
        widgets: "npm-downloads",
      }).success,
    ).toBe(false);
    expect(
      NpmPluginConfigSchema.safeParse({
        package: "react",
        widgets: { downloads: {} },
      }).success,
    ).toBe(false);
    expect(
      NpmPluginConfigSchema.safeParse({
        package: "react",
        widgets: { "npm-downloads": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the object schema from the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "npm.ts"), "utf8");
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/z\.array\(/);
    expect(typesSource).toContain("NpmPluginConfigSchema");
    expect(typesSource).toContain("catalog/npm");
  });
});
