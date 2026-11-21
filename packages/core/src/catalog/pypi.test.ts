import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PYPI_AUTH,
  PYPI_FAIL_WIDGET_STATUSES,
  PYPI_IDENTITY_KEY,
  PYPI_INTEGRATION_ID,
  PYPI_JSON_URL,
  PYPI_MAX_BYTES,
  PYPI_PACK_DEFAULT_WIDGETS,
  PYPI_PLUGIN_ID,
  PYPI_RECENT_URL,
  PYPI_REDIRECT,
  PYPI_TIMEOUT_MS,
  PYPI_WIDGET_IDS,
  PYPI_WIDGET_INTEGRATIONS,
  PypiPluginConfigSchema,
} from "./pypi.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("pypi catalog", () => {
  it("declares auth none, identity package, and the public PyPI URLs", () => {
    expect(PYPI_PLUGIN_ID).toBe("pypi");
    expect(PYPI_INTEGRATION_ID).toBe("pypi");
    expect(PYPI_AUTH).toBe("none");
    expect(PYPI_IDENTITY_KEY).toBe("package");
    expect(PYPI_IDENTITY_KEY).not.toBe("user");
    expect(PYPI_RECENT_URL).toBe("https://pypistats.org/api/packages/");
    expect(PYPI_JSON_URL).toBe("https://pypi.org/pypi/");
    expect(PYPI_TIMEOUT_MS).toBe(10_000);
    expect(PYPI_MAX_BYTES).toBe(1_048_576);
    expect(PYPI_REDIRECT).toBe("error");
    expect(PYPI_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("defaults the pack to pypi-downloads on the pypi integration", () => {
    expect(PYPI_WIDGET_IDS).toEqual(["pypi-downloads", "pypi-project"]);
    expect(PYPI_PACK_DEFAULT_WIDGETS).toEqual(["pypi-downloads"]);
    expect(PYPI_PACK_DEFAULT_WIDGETS).not.toContain("pypi-project");
    expect(PYPI_WIDGET_INTEGRATIONS["pypi-downloads"]).toEqual(["pypi"]);
    expect(PYPI_WIDGET_INTEGRATIONS["pypi-project"]).toEqual(["pypi"]);
  });

  it("requires package and applies widget filename and animate defaults", () => {
    expect(PypiPluginConfigSchema.parse({ package: "requests" })).toEqual({
      package: "requests",
    });
    const parsed = PypiPluginConfigSchema.parse({
      package: "requests",
      widgets: {
        "pypi-downloads": {},
        "pypi-project": { filename: "project", animate: true },
      },
    });
    expect(parsed.widgets?.["pypi-downloads"]).toEqual({
      filename: "pypi-downloads",
      animate: false,
    });
    expect(parsed.widgets?.["pypi-project"]).toEqual({
      filename: "project",
      animate: true,
    });
    expect(
      PypiPluginConfigSchema.parse({
        package: "requests",
        widgets: { "pypi-downloads": {}, "pypi-project": {} },
      }).widgets,
    ).toEqual({
      "pypi-downloads": { filename: "pypi-downloads", animate: false },
      "pypi-project": { filename: "pypi-project", animate: false },
    });
  });

  it("rejects user, an array of widget ids, an empty package, and extra keys", () => {
    expect(PypiPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(PypiPluginConfigSchema.safeParse({ package: "" }).success).toBe(
      false,
    );
    expect(PypiPluginConfigSchema.safeParse({ package: "   " }).success).toBe(
      false,
    );
    expect(PypiPluginConfigSchema.safeParse({ user: "requests" }).success).toBe(
      false,
    );
    expect(
      PypiPluginConfigSchema.safeParse({
        package: "requests",
        user: "requests",
      }).success,
    ).toBe(false);
    expect(
      PypiPluginConfigSchema.safeParse({ username: "requests" }).success,
    ).toBe(false);
    expect(
      PypiPluginConfigSchema.safeParse({
        package: "requests",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      PypiPluginConfigSchema.safeParse({
        package: "requests",
        widgets: ["pypi-downloads"],
      }).success,
    ).toBe(false);
    expect(
      PypiPluginConfigSchema.safeParse({
        package: "requests",
        widgets: { downloads: {} },
      }).success,
    ).toBe(false);
    expect(
      PypiPluginConfigSchema.safeParse({
        package: "requests",
        widgets: { "pypi-downloads": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the object schema from the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "pypi.ts"), "utf8");
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/z\.array\(/);
    expect(typesSource).toContain("PypiPluginConfigSchema");
    expect(typesSource).toContain("catalog/pypi");
  });
});
