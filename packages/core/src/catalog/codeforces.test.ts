import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CODEFORCES_AUTH,
  CODEFORCES_DEFAULT_WIDGET_IDS,
  CODEFORCES_FAIL_WIDGET_STATUSES,
  CODEFORCES_IDENTITY_KEY,
  CODEFORCES_INTEGRATION_ID,
  CODEFORCES_MAX_BYTES,
  CODEFORCES_MISSING_TOKEN_OUTCOME,
  CODEFORCES_PLUGIN_ID,
  CODEFORCES_REDIRECT,
  CODEFORCES_TIMEOUT_MS,
  CODEFORCES_USER_AGENT,
  CODEFORCES_USER_INFO_URL,
  CODEFORCES_USER_RATING_URL,
  CODEFORCES_WIDGET_IDS,
  CODEFORCES_WIDGET_INTEGRATIONS,
  CodeforcesPluginConfigSchema,
  CodeforcesWidgetsConfigSchema,
} from "./codeforces.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("codeforces catalog", () => {
  it("registers auth none, codeforces-rating default, and the codeforces integration", () => {
    expect(CODEFORCES_PLUGIN_ID).toBe("codeforces");
    expect(CODEFORCES_AUTH).toBe("none");
    expect(CODEFORCES_INTEGRATION_ID).toBe("codeforces");
    expect(CODEFORCES_IDENTITY_KEY).toBe("user");
    expect(CODEFORCES_WIDGET_IDS).toEqual([
      "codeforces-rating",
      "codeforces-contests",
    ]);
    expect(CODEFORCES_DEFAULT_WIDGET_IDS).toEqual(["codeforces-rating"]);
    expect(CODEFORCES_DEFAULT_WIDGET_IDS).not.toContain("codeforces-contests");
    expect(CODEFORCES_WIDGET_INTEGRATIONS["codeforces-rating"]).toEqual([
      "codeforces",
    ]);
    expect(CODEFORCES_WIDGET_INTEGRATIONS["codeforces-contests"]).toEqual([
      "codeforces",
    ]);
    expect(CODEFORCES_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(CODEFORCES_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(CODEFORCES_USER_AGENT).toBe("profile-bits");
    expect(CODEFORCES_USER_INFO_URL).toBe(
      "https://codeforces.com/api/user.info",
    );
    expect(CODEFORCES_USER_RATING_URL).toBe(
      "https://codeforces.com/api/user.rating",
    );
    expect(CODEFORCES_TIMEOUT_MS).toBe(10_000);
    expect(CODEFORCES_MAX_BYTES).toBe(1_048_576);
    expect(CODEFORCES_REDIRECT).toBe("error");
    expect(CODEFORCES_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = CodeforcesPluginConfigSchema.parse({ user: "tourist" });
    expect(userOnly).toEqual({ user: "tourist" });

    const parsed = CodeforcesPluginConfigSchema.parse({
      user: "tourist",
      widgets: {
        "codeforces-rating": {},
        "codeforces-contests": { filename: "contests", animate: true },
      },
    });
    expect(parsed.widgets?.["codeforces-rating"]).toEqual({
      filename: "codeforces-rating",
      animate: false,
    });
    expect(parsed.widgets?.["codeforces-contests"]).toEqual({
      filename: "contests",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(CodeforcesPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(CodeforcesPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(CodeforcesPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      CodeforcesPluginConfigSchema.safeParse({ user: "tourist", token: "x" })
        .success,
    ).toBe(false);
    expect(
      CodeforcesPluginConfigSchema.safeParse({
        user: "tourist",
        widgets: ["codeforces-rating"],
      }).success,
    ).toBe(false);
    expect(
      CodeforcesWidgetsConfigSchema.safeParse(["codeforces-rating"]).success,
    ).toBe(false);
    expect(
      CodeforcesPluginConfigSchema.safeParse({
        user: "tourist",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      CodeforcesPluginConfigSchema.safeParse({
        user: "tourist",
        widgets: { "codeforces-rating": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the schema from the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "codeforces.ts"),
      "utf8",
    );
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(typesSource).toContain("CodeforcesPluginConfigSchema");
    expect(typesSource).toContain("catalog/codeforces");
  });
});
