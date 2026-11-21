import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SEMANTICSCHOLAR_ACCEPT,
  SEMANTICSCHOLAR_AUTH,
  SEMANTICSCHOLAR_AUTHOR_PREFIX,
  SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS,
  SEMANTICSCHOLAR_FAIL_WIDGET_STATUSES,
  SEMANTICSCHOLAR_FIELDS,
  SEMANTICSCHOLAR_IDENTITY_KEY,
  SEMANTICSCHOLAR_INTEGRATION_ID,
  SEMANTICSCHOLAR_MAX_BYTES,
  SEMANTICSCHOLAR_MISSING_TOKEN_OUTCOME,
  SEMANTICSCHOLAR_ORIGIN,
  SEMANTICSCHOLAR_PLUGIN_ID,
  SEMANTICSCHOLAR_REDIRECT,
  SEMANTICSCHOLAR_TIMEOUT_MS,
  SEMANTICSCHOLAR_WIDGET_IDS,
  SEMANTICSCHOLAR_WIDGET_INTEGRATIONS,
  SemanticscholarPluginConfigSchema,
  SemanticscholarWidgetsConfigSchema,
} from "./semanticscholar.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("semanticscholar catalog", () => {
  it("registers auth none, s2-author default, and the integration", () => {
    expect(SEMANTICSCHOLAR_PLUGIN_ID).toBe("semanticscholar");
    expect(SEMANTICSCHOLAR_AUTH).toBe("none");
    expect(SEMANTICSCHOLAR_INTEGRATION_ID).toBe("semanticscholar");
    expect(SEMANTICSCHOLAR_IDENTITY_KEY).toBe("id");
    expect(SEMANTICSCHOLAR_WIDGET_IDS).toEqual(["s2-author", "s2-papers"]);
    expect(SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS).toEqual(["s2-author"]);
    expect(SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS).not.toContain("s2-papers");
    expect(SEMANTICSCHOLAR_WIDGET_INTEGRATIONS["s2-author"]).toEqual([
      "semanticscholar",
    ]);
    expect(SEMANTICSCHOLAR_WIDGET_INTEGRATIONS["s2-papers"]).toEqual([
      "semanticscholar",
    ]);
    expect(SEMANTICSCHOLAR_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(SEMANTICSCHOLAR_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(SEMANTICSCHOLAR_ORIGIN).toBe("https://api.semanticscholar.org");
    expect(SEMANTICSCHOLAR_AUTHOR_PREFIX).toBe("/graph/v1/author/");
    expect(SEMANTICSCHOLAR_FIELDS).toContain("papers.title");
    expect(SEMANTICSCHOLAR_ACCEPT).toBe("application/json");
    expect(SEMANTICSCHOLAR_TIMEOUT_MS).toBe(10_000);
    expect(SEMANTICSCHOLAR_MAX_BYTES).toBe(1_048_576);
    expect(SEMANTICSCHOLAR_REDIRECT).toBe("error");
    expect(SEMANTICSCHOLAR_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    const idOnly = SemanticscholarPluginConfigSchema.parse({ id: "1741101" });
    expect(idOnly).toEqual({ id: "1741101" });
    const parsed = SemanticscholarPluginConfigSchema.parse({
      id: "1741101",
      widgets: {
        "s2-author": {},
        "s2-papers": { filename: "papers", animate: true },
      },
    });
    expect(parsed.widgets?.["s2-author"]).toEqual({
      filename: "s2-author",
      animate: false,
    });
    expect(parsed.widgets?.["s2-papers"]).toEqual({
      filename: "papers",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(SemanticscholarPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(SemanticscholarPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({ id: "" }).success,
    ).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({
        id: "1741101",
        user: "x",
      }).success,
    ).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({
        id: "1741101",
        widgets: ["s2-author"],
      }).success,
    ).toBe(false);
    expect(
      SemanticscholarWidgetsConfigSchema.safeParse(["s2-author"]).success,
    ).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({
        id: "1741101",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({
        id: "1741101",
        widgets: { "s2-author": { limit: 3, url: "https://evil.example" } },
      }).success,
    ).toBe(false);
    expect(
      SemanticscholarPluginConfigSchema.safeParse({
        id: "1741101",
        widgets: { "s2-author": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "semanticscholar.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"s2-author"');
    expect(catalogSource).toContain('"s2-papers"');
  });
});
