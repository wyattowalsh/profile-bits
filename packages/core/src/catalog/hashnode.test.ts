import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HASHNODE_AUTH,
  HASHNODE_DEFAULT_WIDGET_IDS,
  HASHNODE_FAIL_WIDGET_STATUSES,
  HASHNODE_GRAPHQL_URL,
  HASHNODE_IDENTITY_KEY,
  HASHNODE_INTEGRATION_ID,
  HASHNODE_MAX_BYTES,
  HASHNODE_MISSING_TOKEN_OUTCOME,
  HASHNODE_PLUGIN_ID,
  HASHNODE_REDIRECT,
  HASHNODE_TIMEOUT_MS,
  HASHNODE_USER_AGENT,
  HASHNODE_WIDGET_IDS,
  HASHNODE_WIDGET_INTEGRATIONS,
  HashnodePluginConfigSchema,
  HashnodeWidgetsConfigSchema,
} from "./hashnode.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("hashnode catalog", () => {
  it("registers auth none and hashnode-posts as the default", () => {
    expect(HASHNODE_PLUGIN_ID).toBe("hashnode");
    expect(HASHNODE_AUTH).toBe("none");
    expect(HASHNODE_INTEGRATION_ID).toBe("hashnode");
    expect(HASHNODE_IDENTITY_KEY).toBe("user");
    expect(HASHNODE_WIDGET_IDS).toEqual([
      "hashnode-posts",
      "hashnode-followers",
    ]);
    expect(HASHNODE_DEFAULT_WIDGET_IDS).toEqual(["hashnode-posts"]);
    expect(HASHNODE_DEFAULT_WIDGET_IDS).not.toContain("hashnode-followers");
    expect(HASHNODE_WIDGET_INTEGRATIONS["hashnode-posts"]).toEqual([
      "hashnode",
    ]);
    expect(HASHNODE_WIDGET_INTEGRATIONS["hashnode-followers"]).toEqual([
      "hashnode",
    ]);
    expect(HASHNODE_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(HASHNODE_GRAPHQL_URL).toBe("https://gql.hashnode.com");
    expect(HASHNODE_USER_AGENT).toBe("profile-bits");
    expect(HASHNODE_TIMEOUT_MS).toBe(10_000);
    expect(HASHNODE_MAX_BYTES).toBe(1_048_576);
    expect(HASHNODE_REDIRECT).toBe("error");
    expect(HASHNODE_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(HashnodePluginConfigSchema.parse({ user: "hashnode" })).toEqual({
      user: "hashnode",
    });
    const parsed = HashnodePluginConfigSchema.parse({
      user: " hashnode ",
      widgets: {
        "hashnode-posts": {},
        "hashnode-followers": { filename: "followers", animate: true },
      },
    });
    expect(parsed.user).toBe("hashnode");
    expect(parsed.widgets?.["hashnode-posts"]).toEqual({
      filename: "hashnode-posts",
      animate: false,
    });
    expect(parsed.widgets?.["hashnode-followers"]).toEqual({
      filename: "followers",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and a host key", () => {
    expect(Object.keys(HashnodePluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(HashnodePluginConfigSchema.safeParse({}).success).toBe(false);
    expect(HashnodePluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(HashnodePluginConfigSchema.safeParse({ user: "   " }).success).toBe(
      false,
    );
    expect(
      HashnodePluginConfigSchema.safeParse({
        user: "hashnode",
        host: "gql.hashnode.com",
      }).success,
    ).toBe(false);
    expect(
      HashnodePluginConfigSchema.safeParse({
        user: "hashnode",
        widgets: ["hashnode-posts"],
      }).success,
    ).toBe(false);
    expect(
      HashnodeWidgetsConfigSchema.safeParse(["hashnode-posts"]).success,
    ).toBe(false);
    expect(
      HashnodePluginConfigSchema.safeParse({
        user: "hashnode",
        widgets: { "hashnode-posts": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "hashnode.ts"),
      "utf8",
    );
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
