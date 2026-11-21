import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SOURCEHUT_AUTH,
  SOURCEHUT_DEFAULT_WIDGET_IDS,
  SOURCEHUT_FAIL_WIDGET_STATUSES,
  SOURCEHUT_IDENTITY_KEY,
  SOURCEHUT_INTEGRATION_ID,
  SOURCEHUT_MAX_BYTES,
  SOURCEHUT_MISSING_TOKEN_OUTCOME,
  SOURCEHUT_PLUGIN_ID,
  SOURCEHUT_QUERY_URL,
  SOURCEHUT_REDIRECT,
  SOURCEHUT_TIMEOUT_MS,
  SOURCEHUT_WIDGET_IDS,
  SOURCEHUT_WIDGET_INTEGRATIONS,
  SourcehutPluginConfigSchema,
  SourcehutWidgetsConfigSchema,
} from "./sourcehut.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("sourcehut catalog", () => {
  it("registers auth none, sourcehut-user default, and the integration", () => {
    expect(SOURCEHUT_PLUGIN_ID).toBe("sourcehut");
    expect(SOURCEHUT_AUTH).toBe("none");
    expect(SOURCEHUT_INTEGRATION_ID).toBe("sourcehut");
    expect(SOURCEHUT_IDENTITY_KEY).toBe("user");
    expect(SOURCEHUT_WIDGET_IDS).toEqual(["sourcehut-user", "sourcehut-repos"]);
    expect(SOURCEHUT_DEFAULT_WIDGET_IDS).toEqual(["sourcehut-user"]);
    expect(SOURCEHUT_DEFAULT_WIDGET_IDS).not.toContain("sourcehut-repos");
    expect(SOURCEHUT_WIDGET_INTEGRATIONS["sourcehut-user"]).toEqual([
      "sourcehut",
    ]);
    expect(SOURCEHUT_WIDGET_INTEGRATIONS["sourcehut-repos"]).toEqual([
      "sourcehut",
    ]);
    expect(SOURCEHUT_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(SOURCEHUT_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(SOURCEHUT_QUERY_URL).toBe("https://meta.sr.ht/query");
    expect(SOURCEHUT_TIMEOUT_MS).toBe(10_000);
    expect(SOURCEHUT_MAX_BYTES).toBe(1_048_576);
    expect(SOURCEHUT_REDIRECT).toBe("error");
    expect(SOURCEHUT_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = SourcehutPluginConfigSchema.parse({ user: "sircmpwn" });
    expect(userOnly).toEqual({ user: "sircmpwn" });
    const parsed = SourcehutPluginConfigSchema.parse({
      user: "sircmpwn",
      widgets: {
        "sourcehut-user": {},
        "sourcehut-repos": { filename: "repos", animate: true },
      },
    });
    expect(parsed.widgets?.["sourcehut-user"]).toEqual({
      filename: "sourcehut-user",
      animate: false,
    });
    expect(parsed.widgets?.["sourcehut-repos"]).toEqual({
      filename: "repos",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(SourcehutPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(SourcehutPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(SourcehutPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      SourcehutPluginConfigSchema.safeParse({ user: "sircmpwn", token: "x" })
        .success,
    ).toBe(false);
    expect(
      SourcehutPluginConfigSchema.safeParse({
        user: "sircmpwn",
        widgets: ["sourcehut-user"],
      }).success,
    ).toBe(false);
    expect(
      SourcehutWidgetsConfigSchema.safeParse(["sourcehut-user"]).success,
    ).toBe(false);
    expect(
      SourcehutPluginConfigSchema.safeParse({
        user: "sircmpwn",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      SourcehutPluginConfigSchema.safeParse({
        user: "sircmpwn",
        widgets: {
          "sourcehut-user": { limit: 3, url: "https://evil.example" },
        },
      }).success,
    ).toBe(false);
    expect(
      SourcehutPluginConfigSchema.safeParse({
        user: "sircmpwn",
        widgets: { "sourcehut-user": { headers: {}, bits: [] } },
      }).success,
    ).toBe(false);
  });

  it("keeps the catalog module free of types.ts and of a widget id array", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "sourcehut.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain('"sourcehut-user"');
    expect(catalogSource).toContain('"sourcehut-repos"');
  });
});
