import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ORCID_ACCEPT,
  ORCID_AUTH,
  ORCID_DEFAULT_WIDGET_IDS,
  ORCID_FAIL_WIDGET_STATUSES,
  ORCID_IDENTITY_KEY,
  ORCID_INTEGRATION_ID,
  ORCID_MAX_BYTES,
  ORCID_MISSING_TOKEN_OUTCOME,
  ORCID_ORIGIN,
  ORCID_PLUGIN_ID,
  ORCID_RECORD_PREFIX,
  ORCID_REDIRECT,
  ORCID_TIMEOUT_MS,
  ORCID_WIDGET_IDS,
  ORCID_WIDGET_INTEGRATIONS,
  OrcidPluginConfigSchema,
  OrcidWidgetsConfigSchema,
} from "./orcid.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("orcid catalog", () => {
  it("registers auth none, orcid-person default, and the integration", () => {
    expect(ORCID_PLUGIN_ID).toBe("orcid");
    expect(ORCID_AUTH).toBe("none");
    expect(ORCID_INTEGRATION_ID).toBe("orcid");
    expect(ORCID_IDENTITY_KEY).toBe("id");
    expect(ORCID_WIDGET_IDS).toEqual(["orcid-person", "orcid-works"]);
    expect(ORCID_DEFAULT_WIDGET_IDS).toEqual(["orcid-person"]);
    expect(ORCID_DEFAULT_WIDGET_IDS).not.toContain("orcid-works");
    expect(ORCID_WIDGET_INTEGRATIONS["orcid-person"]).toEqual(["orcid"]);
    expect(ORCID_WIDGET_INTEGRATIONS["orcid-works"]).toEqual(["orcid"]);
    expect(ORCID_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(ORCID_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(ORCID_ORIGIN).toBe("https://pub.orcid.org");
    expect(ORCID_RECORD_PREFIX).toBe("/v3.0/");
    expect(ORCID_ACCEPT).toBe("application/json");
    expect(ORCID_TIMEOUT_MS).toBe(10_000);
    expect(ORCID_MAX_BYTES).toBe(1_048_576);
    expect(ORCID_REDIRECT).toBe("error");
    expect(ORCID_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    const idOnly = OrcidPluginConfigSchema.parse({
      id: "0000-0002-1825-0097",
    });
    expect(idOnly).toEqual({ id: "0000-0002-1825-0097" });
    const parsed = OrcidPluginConfigSchema.parse({
      id: "0000-0002-1825-0097",
      widgets: {
        "orcid-person": {},
        "orcid-works": { filename: "works", animate: true },
      },
    });
    expect(parsed.widgets?.["orcid-person"]).toEqual({
      filename: "orcid-person",
      animate: false,
    });
    expect(parsed.widgets?.["orcid-works"]).toEqual({
      filename: "works",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(OrcidPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(OrcidPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(OrcidPluginConfigSchema.safeParse({ id: "" }).success).toBe(false);
    expect(
      OrcidPluginConfigSchema.safeParse({
        id: "0000-0002-1825-0097",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      OrcidPluginConfigSchema.safeParse({
        id: "0000-0002-1825-0097",
        widgets: ["orcid-person"],
      }).success,
    ).toBe(false);
    expect(OrcidWidgetsConfigSchema.safeParse(["orcid-person"]).success).toBe(
      false,
    );
    expect(
      OrcidPluginConfigSchema.safeParse({
        id: "0000-0002-1825-0097",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      OrcidPluginConfigSchema.safeParse({
        id: "0000-0002-1825-0097",
        widgets: {
          "orcid-person": { limit: 3, url: "https://evil.example" },
        },
      }).success,
    ).toBe(false);
    expect(
      OrcidPluginConfigSchema.safeParse({
        id: "0000-0002-1825-0097",
        widgets: { "orcid-person": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "orcid.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"orcid-person"');
    expect(catalogSource).toContain('"orcid-works"');
  });
});
