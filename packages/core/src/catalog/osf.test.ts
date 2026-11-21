import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  OSF_ACCEPT,
  OSF_AUTH,
  OSF_DEFAULT_WIDGET_IDS,
  OSF_FAIL_WIDGET_STATUSES,
  OSF_IDENTITY_KEY,
  OSF_INTEGRATION_ID,
  OSF_MAX_BYTES,
  OSF_MISSING_TOKEN_OUTCOME,
  OSF_ORIGIN,
  OSF_PLUGIN_ID,
  OSF_REDIRECT,
  OSF_TIMEOUT_MS,
  OSF_USERS_PREFIX,
  OSF_WIDGET_IDS,
  OSF_WIDGET_INTEGRATIONS,
  OsfPluginConfigSchema,
  OsfWidgetsConfigSchema,
} from "./osf.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("osf catalog", () => {
  it("registers auth none, osf-user default, and the integration", () => {
    expect(OSF_PLUGIN_ID).toBe("osf");
    expect(OSF_AUTH).toBe("none");
    expect(OSF_INTEGRATION_ID).toBe("osf");
    expect(OSF_IDENTITY_KEY).toBe("id");
    expect(OSF_WIDGET_IDS).toEqual(["osf-user", "osf-nodes"]);
    expect(OSF_DEFAULT_WIDGET_IDS).toEqual(["osf-user"]);
    expect(OSF_DEFAULT_WIDGET_IDS).not.toContain("osf-nodes");
    expect(OSF_WIDGET_INTEGRATIONS["osf-user"]).toEqual(["osf"]);
    expect(OSF_WIDGET_INTEGRATIONS["osf-nodes"]).toEqual(["osf"]);
    expect(OSF_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(OSF_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(OSF_ORIGIN).toBe("https://api.osf.io");
    expect(OSF_USERS_PREFIX).toBe("/v2/users/");
    expect(OSF_ACCEPT).toBe("application/json");
    expect(OSF_TIMEOUT_MS).toBe(10_000);
    expect(OSF_MAX_BYTES).toBe(1_048_576);
    expect(OSF_REDIRECT).toBe("error");
    expect(OSF_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    const idOnly = OsfPluginConfigSchema.parse({ id: "abcde" });
    expect(idOnly).toEqual({ id: "abcde" });
    const parsed = OsfPluginConfigSchema.parse({
      id: "abcde",
      widgets: {
        "osf-user": {},
        "osf-nodes": { filename: "nodes", animate: true },
      },
    });
    expect(parsed.widgets?.["osf-user"]).toEqual({
      filename: "osf-user",
      animate: false,
    });
    expect(parsed.widgets?.["osf-nodes"]).toEqual({
      filename: "nodes",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(OsfPluginConfigSchema.shape)).toEqual(["id", "widgets"]);
    expect(OsfPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(OsfPluginConfigSchema.safeParse({ id: "" }).success).toBe(false);
    expect(
      OsfPluginConfigSchema.safeParse({ id: "abcde", user: "x" }).success,
    ).toBe(false);
    expect(
      OsfPluginConfigSchema.safeParse({
        id: "abcde",
        widgets: ["osf-user"],
      }).success,
    ).toBe(false);
    expect(OsfWidgetsConfigSchema.safeParse(["osf-user"]).success).toBe(false);
    expect(
      OsfPluginConfigSchema.safeParse({
        id: "abcde",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      OsfPluginConfigSchema.safeParse({
        id: "abcde",
        widgets: { "osf-user": { limit: 3, url: "https://evil.example" } },
      }).success,
    ).toBe(false);
    expect(
      OsfPluginConfigSchema.safeParse({
        id: "abcde",
        widgets: { "osf-user": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "osf.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"osf-user"');
    expect(catalogSource).toContain('"osf-nodes"');
  });
});
