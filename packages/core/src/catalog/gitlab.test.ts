import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  GITLAB_AUTH,
  GITLAB_DEFAULT_HOST,
  GITLAB_DEFAULT_WIDGET_IDS,
  GITLAB_FAIL_WIDGET_STATUSES,
  GITLAB_IDENTITY_KEY,
  GITLAB_INTEGRATION_ID,
  GITLAB_MAX_BYTES,
  GITLAB_MISSING_TOKEN_OUTCOME,
  GITLAB_PLUGIN_ID,
  GITLAB_REDIRECT,
  GITLAB_TIMEOUT_MS,
  GITLAB_USERS_PATH,
  GITLAB_WIDGET_IDS,
  GITLAB_WIDGET_INTEGRATIONS,
  GitlabPluginConfigSchema,
  GitlabWidgetsConfigSchema,
} from "./gitlab.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("gitlab catalog", () => {
  it("registers optional auth, gitlab-projects default, and the gitlab integration", () => {
    expect(GITLAB_PLUGIN_ID).toBe("gitlab");
    expect(GITLAB_AUTH).toBe("optional");
    expect(GITLAB_INTEGRATION_ID).toBe("gitlab");
    expect(GITLAB_IDENTITY_KEY).toBe("user");
    expect(GITLAB_WIDGET_IDS).toEqual(["gitlab-projects", "gitlab-activity"]);
    expect(GITLAB_DEFAULT_WIDGET_IDS).toEqual(["gitlab-projects"]);
    expect(GITLAB_DEFAULT_WIDGET_IDS).not.toContain("gitlab-activity");
    expect(GITLAB_WIDGET_INTEGRATIONS["gitlab-projects"]).toEqual(["gitlab"]);
    expect(GITLAB_WIDGET_INTEGRATIONS["gitlab-activity"]).toEqual(["gitlab"]);
    expect(GITLAB_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(GITLAB_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(GITLAB_DEFAULT_HOST).toBe("gitlab.com");
    expect(GITLAB_USERS_PATH).toBe("/api/v4/users");
    expect(GITLAB_TIMEOUT_MS).toBe(10_000);
    expect(GITLAB_MAX_BYTES).toBe(1_048_576);
    expect(GITLAB_REDIRECT).toBe("manual");
    expect(GITLAB_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("defaults host and widget filename and animate", () => {
    const userOnly = GitlabPluginConfigSchema.parse({ user: "gitlab-org" });
    expect(userOnly).toEqual({ user: "gitlab-org", host: "gitlab.com" });

    const parsed = GitlabPluginConfigSchema.parse({
      user: "gitlab-org",
      host: "gitlab.example",
      token_env: "GITLAB_TOKEN",
      widgets: {
        "gitlab-projects": {},
        "gitlab-activity": { filename: "activity", animate: true },
      },
    });
    expect(parsed.host).toBe("gitlab.example");
    expect(parsed.token_env).toBe("GITLAB_TOKEN");
    expect(parsed.widgets?.["gitlab-projects"]).toEqual({
      filename: "gitlab-projects",
      animate: false,
    });
    expect(parsed.widgets?.["gitlab-activity"]).toEqual({
      filename: "activity",
      animate: true,
    });
  });

  it("rejects an empty user, a site key, unknown widgets, and a widget id list", () => {
    expect(Object.keys(GitlabPluginConfigSchema.shape)).toEqual([
      "user",
      "host",
      "token_env",
      "widgets",
    ]);
    expect(GitlabPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({ user: "" }).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        host: "https://gitlab.com",
      }).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        token_env: "INPUT_GITLAB_TOKEN",
      }).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        token: "secret",
      }).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        widgets: ["gitlab-projects"],
      }).success,
    ).toBe(false);
    expect(
      GitlabWidgetsConfigSchema.safeParse(["gitlab-projects"]).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        widgets: { "gitlab-extra": {} },
      }).success,
    ).toBe(false);
    expect(
      GitlabPluginConfigSchema.safeParse({
        user: "gitlab-org",
        widgets: { "gitlab-projects": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets as an object", () => {
    const catalogSource = readFileSync(join(catalogDir, "gitlab.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
