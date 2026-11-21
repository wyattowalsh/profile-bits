import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DBLP_ACCEPT,
  DBLP_AUTH,
  DBLP_AUTHOR_URL,
  DBLP_DEFAULT_WIDGET_IDS,
  DBLP_FAIL_WIDGET_STATUSES,
  DBLP_IDENTITY_KEY,
  DBLP_INTEGRATION_ID,
  DBLP_MAX_BYTES,
  DBLP_MISSING_TOKEN_OUTCOME,
  DBLP_PLUGIN_ID,
  DBLP_PUBL_PATH,
  DBLP_REDIRECT,
  DBLP_TIMEOUT_MS,
  DBLP_WIDGET_IDS,
  DBLP_WIDGET_INTEGRATIONS,
  DblpPluginConfigSchema,
  DblpWidgetsConfigSchema,
} from "./dblp.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));
const sample = "h/Hopcroft:John_E";

describe("dblp catalog", () => {
  it("registers auth none, dblp-author default, and the integration", () => {
    expect(DBLP_PLUGIN_ID).toBe("dblp");
    expect(DBLP_AUTH).toBe("none");
    expect(DBLP_INTEGRATION_ID).toBe("dblp");
    expect(DBLP_IDENTITY_KEY).toBe("id");
    expect(DBLP_WIDGET_IDS).toEqual(["dblp-author", "dblp-pubs"]);
    expect(DBLP_DEFAULT_WIDGET_IDS).toEqual(["dblp-author"]);
    expect(DBLP_DEFAULT_WIDGET_IDS).not.toContain("dblp-pubs");
    expect(DBLP_WIDGET_INTEGRATIONS["dblp-author"]).toEqual(["dblp"]);
    expect(DBLP_WIDGET_INTEGRATIONS["dblp-pubs"]).toEqual(["dblp"]);
    expect(DBLP_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(DBLP_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(DBLP_AUTHOR_URL).toBe("https://dblp.org/search/author/api");
    expect(DBLP_PUBL_PATH).toBe("/search/publ/api");
    expect(DBLP_ACCEPT).toBe("application/json");
    expect(DBLP_TIMEOUT_MS).toBe(10_000);
    expect(DBLP_MAX_BYTES).toBe(1_048_576);
    expect(DBLP_REDIRECT).toBe("error");
    expect(DBLP_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    const idOnly = DblpPluginConfigSchema.parse({ id: sample });
    expect(idOnly).toEqual({ id: sample });
    const parsed = DblpPluginConfigSchema.parse({
      id: sample,
      widgets: {
        "dblp-author": {},
        "dblp-pubs": { filename: "pubs", animate: true },
      },
    });
    expect(parsed.widgets?.["dblp-author"]).toEqual({
      filename: "dblp-author",
      animate: false,
    });
    expect(parsed.widgets?.["dblp-pubs"]).toEqual({
      filename: "pubs",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(DblpPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(DblpPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(DblpPluginConfigSchema.safeParse({ id: "" }).success).toBe(false);
    expect(
      DblpPluginConfigSchema.safeParse({ id: sample, user: "x" }).success,
    ).toBe(false);
    expect(
      DblpPluginConfigSchema.safeParse({
        id: sample,
        widgets: ["dblp-author"],
      }).success,
    ).toBe(false);
    expect(DblpWidgetsConfigSchema.safeParse(["dblp-author"]).success).toBe(
      false,
    );
    expect(
      DblpPluginConfigSchema.safeParse({
        id: sample,
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      DblpPluginConfigSchema.safeParse({
        id: sample,
        widgets: { "dblp-author": { limit: 3, url: "https://evil.example" } },
      }).success,
    ).toBe(false);
    expect(
      DblpPluginConfigSchema.safeParse({
        id: sample,
        widgets: { "dblp-author": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "dblp.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"dblp-author"');
    expect(catalogSource).toContain('"dblp-pubs"');
  });
});
