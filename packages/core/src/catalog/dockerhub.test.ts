import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DOCKERHUB_AUTH,
  DOCKERHUB_DEFAULT_WIDGET_IDS,
  DOCKERHUB_FAIL_WIDGET_STATUSES,
  DOCKERHUB_IDENTITY_KEY,
  DOCKERHUB_INTEGRATION_ID,
  DOCKERHUB_MAX_BYTES,
  DOCKERHUB_MISSING_TOKEN_OUTCOME,
  DOCKERHUB_ORIGIN,
  DOCKERHUB_PLUGIN_ID,
  DOCKERHUB_REDIRECT,
  DOCKERHUB_REPOSITORIES_PATH,
  DOCKERHUB_TIMEOUT_MS,
  DOCKERHUB_USER_AGENT,
  DOCKERHUB_WIDGET_IDS,
  DOCKERHUB_WIDGET_INTEGRATIONS,
  DockerhubPluginConfigSchema,
  DockerhubWidgetsConfigSchema,
} from "./dockerhub.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("dockerhub catalog", () => {
  it("registers auth none, docker-pulls default, and repository identity", () => {
    expect(DOCKERHUB_PLUGIN_ID).toBe("dockerhub");
    expect(DOCKERHUB_AUTH).toBe("none");
    expect(DOCKERHUB_INTEGRATION_ID).toBe("dockerhub");
    expect(DOCKERHUB_IDENTITY_KEY).toBe("repository");
    expect(DOCKERHUB_WIDGET_IDS).toEqual(["docker-pulls", "docker-repo"]);
    expect(DOCKERHUB_DEFAULT_WIDGET_IDS).toEqual(["docker-pulls"]);
    expect(DOCKERHUB_DEFAULT_WIDGET_IDS).not.toContain("docker-repo");
    expect(DOCKERHUB_WIDGET_INTEGRATIONS["docker-pulls"]).toEqual([
      "dockerhub",
    ]);
    expect(DOCKERHUB_WIDGET_INTEGRATIONS["docker-repo"]).toEqual(["dockerhub"]);
    expect(DOCKERHUB_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(DOCKERHUB_ORIGIN).toBe("https://hub.docker.com");
    expect(DOCKERHUB_REPOSITORIES_PATH).toBe("/v2/repositories");
    expect(DOCKERHUB_USER_AGENT).toBe("profile-bits");
    expect(DOCKERHUB_TIMEOUT_MS).toBe(10_000);
    expect(DOCKERHUB_MAX_BYTES).toBe(1_048_576);
    expect(DOCKERHUB_REDIRECT).toBe("error");
    expect(DOCKERHUB_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses namespace/name and applies widget defaults", () => {
    expect(
      DockerhubPluginConfigSchema.parse({ repository: "library/nginx" }),
    ).toEqual({ repository: "library/nginx" });
    const parsed = DockerhubPluginConfigSchema.parse({
      repository: " Library/Nginx ",
      widgets: {
        "docker-pulls": {},
        "docker-repo": { filename: "repo", animate: true },
      },
    });
    expect(parsed.repository).toBe("Library/Nginx");
    expect(parsed.widgets?.["docker-pulls"]).toEqual({
      filename: "docker-pulls",
      animate: false,
    });
    expect(parsed.widgets?.["docker-repo"]).toEqual({
      filename: "repo",
      animate: true,
    });
  });

  it("rejects user, a bare name, unknown keys, and an id list", () => {
    expect(Object.keys(DockerhubPluginConfigSchema.shape)).toEqual([
      "repository",
      "widgets",
    ]);
    expect(DockerhubPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      DockerhubPluginConfigSchema.safeParse({ repository: "nginx" }).success,
    ).toBe(false);
    expect(
      DockerhubPluginConfigSchema.safeParse({ repository: "a/b/c" }).success,
    ).toBe(false);
    expect(
      DockerhubPluginConfigSchema.safeParse({ user: "library/nginx" }).success,
    ).toBe(false);
    expect(
      DockerhubPluginConfigSchema.safeParse({
        repository: "library/nginx",
        widgets: ["docker-pulls"],
      }).success,
    ).toBe(false);
    expect(
      DockerhubWidgetsConfigSchema.safeParse(["docker-pulls"]).success,
    ).toBe(false);
    expect(
      DockerhubPluginConfigSchema.safeParse({
        repository: "library/nginx",
        widgets: { "docker-pulls": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "dockerhub.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
