import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CODEBERG_AUTH,
  CODEBERG_DEFAULT_WIDGET_IDS,
  CODEBERG_FAIL_WIDGET_STATUSES,
  CODEBERG_IDENTITY_KEY,
  CODEBERG_INTEGRATION_ID,
  CODEBERG_MAX_BYTES,
  CODEBERG_MISSING_TOKEN_OUTCOME,
  CODEBERG_ORIGIN,
  CODEBERG_PLUGIN_ID,
  CODEBERG_REDIRECT,
  CODEBERG_TIMEOUT_MS,
  CODEBERG_USER_AGENT,
  CODEBERG_WIDGET_IDS,
  CODEBERG_WIDGET_INTEGRATIONS,
  CodebergPluginConfigSchema,
  CodebergWidgetsConfigSchema,
} from "./codeberg.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("codeberg catalog", () => {
  it("registers optional auth and codeberg-repos as the default", () => {
    expect(CODEBERG_PLUGIN_ID).toBe("codeberg");
    expect(CODEBERG_AUTH).toBe("optional");
    expect(CODEBERG_INTEGRATION_ID).toBe("codeberg");
    expect(CODEBERG_IDENTITY_KEY).toBe("user");
    expect(CODEBERG_WIDGET_IDS).toEqual(["codeberg-repos", "codeberg-stars"]);
    expect(CODEBERG_DEFAULT_WIDGET_IDS).toEqual(["codeberg-repos"]);
    expect(CODEBERG_DEFAULT_WIDGET_IDS).not.toContain("codeberg-stars");
    expect(CODEBERG_WIDGET_INTEGRATIONS["codeberg-repos"]).toEqual([
      "codeberg",
    ]);
    expect(CODEBERG_WIDGET_INTEGRATIONS["codeberg-stars"]).toEqual([
      "codeberg",
    ]);
    expect(CODEBERG_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(CODEBERG_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(CODEBERG_ORIGIN).toBe("https://codeberg.org");
    expect(CODEBERG_USER_AGENT).toBe("profile-bits");
    expect(CODEBERG_TIMEOUT_MS).toBe(10_000);
    expect(CODEBERG_MAX_BYTES).toBe(1_048_576);
    expect(CODEBERG_REDIRECT).toBe("error");
    expect(CODEBERG_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user without a token and applies widget defaults", () => {
    expect(CodebergPluginConfigSchema.parse({ user: "codeberg" })).toEqual({
      user: "codeberg",
    });
    const parsed = CodebergPluginConfigSchema.parse({
      user: " codeberg ",
      token_env: "CODEBERG_TOKEN",
      widgets: {
        "codeberg-repos": {},
        "codeberg-stars": { filename: "stars", animate: true },
      },
    });
    expect(parsed.user).toBe("codeberg");
    expect(parsed.token_env).toBe("CODEBERG_TOKEN");
    expect(parsed.widgets?.["codeberg-repos"]).toEqual({
      filename: "codeberg-repos",
      animate: false,
    });
    expect(parsed.widgets?.["codeberg-stars"]).toEqual({
      filename: "stars",
      animate: true,
    });
  });

  it("rejects an empty user, a secret token_env, and an id list", () => {
    expect(Object.keys(CodebergPluginConfigSchema.shape)).toEqual([
      "user",
      "token_env",
      "widgets",
    ]);
    expect(CodebergPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(CodebergPluginConfigSchema.safeParse({ user: " " }).success).toBe(
      false,
    );
    expect(
      CodebergPluginConfigSchema.safeParse({
        user: "codeberg",
        token_env: "INPUT_CODEBERG_TOKEN",
      }).success,
    ).toBe(false);
    expect(
      CodebergPluginConfigSchema.safeParse({
        user: "codeberg",
        token_env: "Bearer secret",
      }).success,
    ).toBe(false);
    expect(
      CodebergPluginConfigSchema.safeParse({
        user: "codeberg",
        widgets: ["codeberg-repos"],
      }).success,
    ).toBe(false);
    expect(
      CodebergWidgetsConfigSchema.safeParse(["codeberg-repos"]).success,
    ).toBe(false);
    expect(
      CodebergPluginConfigSchema.safeParse({
        user: "codeberg",
        widgets: { "codeberg-repos": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "codeberg.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).toContain("token_env");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
