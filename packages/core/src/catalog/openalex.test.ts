import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  OPENALEX_AUTH,
  OPENALEX_DEFAULT_WIDGET_IDS,
  OPENALEX_FAIL_WIDGET_STATUSES,
  OPENALEX_HOST,
  OPENALEX_IDENTITY_KEY,
  OPENALEX_INTEGRATION_ID,
  OPENALEX_MAX_BYTES,
  OPENALEX_MISSING_TOKEN_OUTCOME,
  OPENALEX_ORIGIN,
  OPENALEX_PLUGIN_ID,
  OPENALEX_REDIRECT,
  OPENALEX_TIMEOUT_MS,
  OPENALEX_USER_AGENT,
  OPENALEX_WIDGET_IDS,
  OPENALEX_WIDGET_INTEGRATIONS,
  OpenalexPluginConfigSchema,
  OpenalexWidgetsConfigSchema,
} from "./openalex.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("openalex catalog", () => {
  it("registers auth none, openalex-works default, and the openalex integration", () => {
    expect(OPENALEX_PLUGIN_ID).toBe("openalex");
    expect(OPENALEX_AUTH).toBe("none");
    expect(OPENALEX_INTEGRATION_ID).toBe("openalex");
    expect(OPENALEX_IDENTITY_KEY).toBe("id");
    expect(OPENALEX_WIDGET_IDS).toEqual([
      "openalex-works",
      "openalex-citations",
    ]);
    expect(OPENALEX_DEFAULT_WIDGET_IDS).toEqual(["openalex-works"]);
    expect(OPENALEX_DEFAULT_WIDGET_IDS).not.toContain("openalex-citations");
    expect(OPENALEX_WIDGET_INTEGRATIONS["openalex-works"]).toEqual(["openalex"]);
    expect(OPENALEX_WIDGET_INTEGRATIONS["openalex-citations"]).toEqual([
      "openalex",
    ]);
    expect(OPENALEX_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(OPENALEX_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(OPENALEX_ORIGIN).toBe("https://api.openalex.org");
    expect(OPENALEX_HOST).toBe("api.openalex.org");
    expect(OPENALEX_USER_AGENT).toBe("profile-bits");
    expect(OPENALEX_TIMEOUT_MS).toBe(10_000);
    expect(OPENALEX_MAX_BYTES).toBe(1_048_576);
    expect(OPENALEX_REDIRECT).toBe("error");
    expect(OPENALEX_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and applies widget filename and animate defaults", () => {
    expect(OpenalexPluginConfigSchema.parse({ id: "A5023888391" })).toEqual({
      id: "A5023888391",
    });
    const parsed = OpenalexPluginConfigSchema.parse({
      id: "A5023888391",
      widgets: {
        "openalex-works": {},
        "openalex-citations": { filename: "citations", animate: true },
      },
    });
    expect(parsed.widgets?.["openalex-works"]).toEqual({
      filename: "openalex-works",
      animate: false,
    });
    expect(parsed.widgets?.["openalex-citations"]).toEqual({
      filename: "citations",
      animate: true,
    });
  });

  it("rejects an empty id, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(OpenalexPluginConfigSchema.shape)).toEqual([
      "id",
      "widgets",
    ]);
    expect(OpenalexPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(OpenalexPluginConfigSchema.safeParse({ id: "" }).success).toBe(
      false,
    );
    expect(
      OpenalexPluginConfigSchema.safeParse({ id: "A1", token: "x" }).success,
    ).toBe(false);
    expect(
      OpenalexPluginConfigSchema.safeParse({
        id: "A1",
        url: "https://api.openalex.org",
      }).success,
    ).toBe(false);
    expect(
      OpenalexPluginConfigSchema.safeParse({ id: "A1", headers: {} }).success,
    ).toBe(false);
    expect(
      OpenalexPluginConfigSchema.safeParse({ id: "A1", bits: ["Table"] })
        .success,
    ).toBe(false);
    expect(
      OpenalexPluginConfigSchema.safeParse({
        id: "A1",
        widgets: ["openalex-works"],
      }).success,
    ).toBe(false);
    expect(
      OpenalexWidgetsConfigSchema.safeParse(["openalex-works"]).success,
    ).toBe(false);
    expect(
      OpenalexPluginConfigSchema.safeParse({
        id: "A1",
        widgets: { "openalex-works": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "openalex.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
