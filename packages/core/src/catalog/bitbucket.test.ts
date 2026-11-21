import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BITBUCKET_AUTH,
  BITBUCKET_DEFAULT_WIDGET_IDS,
  BITBUCKET_FAIL_WIDGET_STATUSES,
  BITBUCKET_IDENTITY_KEY,
  BITBUCKET_INTEGRATION_ID,
  BITBUCKET_MAX_BYTES,
  BITBUCKET_MISSING_TOKEN_OUTCOME,
  BITBUCKET_ORIGIN,
  BITBUCKET_PLUGIN_ID,
  BITBUCKET_REDIRECT,
  BITBUCKET_TIMEOUT_MS,
  BITBUCKET_USER_AGENT,
  BITBUCKET_WIDGET_IDS,
  BITBUCKET_WIDGET_INTEGRATIONS,
  BITBUCKET_USERS_PREFIX,
  BITBUCKET_REPOS_PREFIX,
  BitbucketPluginConfigSchema,
  BitbucketWidgetsConfigSchema,
} from "./bitbucket.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("bitbucket catalog", () => {
  it("registers auth none, the pinned origin, and bitbucket-user as the default", () => {
    expect(BITBUCKET_PLUGIN_ID).toBe("bitbucket");
    expect(BITBUCKET_AUTH).toBe("none");
    expect(BITBUCKET_INTEGRATION_ID).toBe("bitbucket");
    expect(BITBUCKET_IDENTITY_KEY).toBe("user");
    expect(BITBUCKET_WIDGET_IDS).toEqual([
      "bitbucket-user",
      "bitbucket-repos",
    ]);
    expect(BITBUCKET_WIDGET_IDS).toHaveLength(2);
    expect(BITBUCKET_DEFAULT_WIDGET_IDS).toEqual(["bitbucket-user"]);
    expect(BITBUCKET_DEFAULT_WIDGET_IDS).not.toContain("bitbucket-repos");
    expect(BITBUCKET_WIDGET_INTEGRATIONS["bitbucket-user"]).toEqual([
      "bitbucket",
    ]);
    expect(BITBUCKET_WIDGET_INTEGRATIONS["bitbucket-repos"]).toEqual([
      "bitbucket",
    ]);
    expect(BITBUCKET_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(BITBUCKET_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(BITBUCKET_ORIGIN).toBe("https://api.bitbucket.org");
    expect(BITBUCKET_USERS_PREFIX).toBe("/2.0/users/");
    expect(BITBUCKET_REPOS_PREFIX).toBe("/2.0/repositories/");
    expect(BITBUCKET_USER_AGENT).toBe("profile-bits");
    expect(BITBUCKET_TIMEOUT_MS).toBe(10_000);
    expect(BITBUCKET_MAX_BYTES).toBe(1_048_576);
    expect(BITBUCKET_REDIRECT).toBe("error");
    expect(BITBUCKET_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const identityOnly = BitbucketPluginConfigSchema.parse({
      user: "atlassian",
    });
    expect(identityOnly).toEqual({
      user: "atlassian",
    });
    const parsed = BitbucketPluginConfigSchema.parse({
      user: "atlassian",
      widgets: {
        "bitbucket-user": {},
        "bitbucket-repos": { filename: "custom", animate: true },
      },
    });
    expect(parsed.widgets?.["bitbucket-user"]).toEqual({
      filename: "bitbucket-user",
      animate: false,
    });
    expect(parsed.widgets?.["bitbucket-repos"]).toEqual({
      filename: "custom",
      animate: true,
    });
  });

  it("rejects an empty identity, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(BitbucketPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(BitbucketPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({ user: "" }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({ user: "   " }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        package: "x",
      }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        token_env: "X",
      }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        host: "example.com",
      }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        widgets: ["bitbucket-user"],
      }).success,
    ).toBe(false);
    expect(
      BitbucketWidgetsConfigSchema.safeParse(["bitbucket-user"])
        .success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      BitbucketPluginConfigSchema.safeParse({
        user: "atlassian",
        widgets: { "bitbucket-user": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not use a widget id array", () => {
    const catalogSource = readFileSync(join(catalogDir, "bitbucket.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
