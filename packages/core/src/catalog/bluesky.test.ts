import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BLUESKY_AUTH,
  BLUESKY_DEFAULT_WIDGET_IDS,
  BLUESKY_INTEGRATION_ID,
  BLUESKY_MISSING_TOKEN_OUTCOME,
  BLUESKY_WIDGET_IDS,
  BLUESKY_WIDGET_INTEGRATIONS,
  BlueskyPluginConfigSchema,
  BlueskyWidgetsConfigSchema,
} from "./bluesky.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("bluesky catalog", () => {
  it("registers auth none, bsky-profile default, and the bluesky integration", () => {
    expect(BLUESKY_AUTH).toBe("none");
    expect(BLUESKY_INTEGRATION_ID).toBe("bluesky");
    expect(BLUESKY_WIDGET_IDS).toEqual(["bsky-profile", "bsky-posts"]);
    expect(BLUESKY_DEFAULT_WIDGET_IDS).toEqual(["bsky-profile"]);
    expect(BLUESKY_DEFAULT_WIDGET_IDS).not.toContain("bsky-posts");
    expect(BLUESKY_WIDGET_INTEGRATIONS["bsky-profile"]).toEqual(["bluesky"]);
    expect(BLUESKY_WIDGET_INTEGRATIONS["bsky-posts"]).toEqual(["bluesky"]);
    expect(BLUESKY_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(BLUESKY_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = BlueskyPluginConfigSchema.parse({
      user: "alice.bsky.social",
    });
    expect(userOnly).toEqual({ user: "alice.bsky.social" });

    const parsed = BlueskyPluginConfigSchema.parse({
      user: "  alice.bsky.social  ",
      widgets: {
        "bsky-profile": {},
        "bsky-posts": { filename: "posts", animate: true },
      },
    });
    expect(parsed.user).toBe("alice.bsky.social");
    expect(parsed.widgets?.["bsky-profile"]).toEqual({
      filename: "bsky-profile",
      animate: false,
    });
    expect(parsed.widgets?.["bsky-posts"]).toEqual({
      filename: "posts",
      animate: true,
    });
  });

  it("rejects an empty user, an id array, unknown keys, and unknown widget options", () => {
    expect(BlueskyPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(BlueskyPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(BlueskyPluginConfigSchema.safeParse({ user: "   " }).success).toBe(
      false,
    );
    expect(
      BlueskyPluginConfigSchema.safeParse({
        user: "alice.bsky.social",
        token: "x",
      }).success,
    ).toBe(false);
    expect(BlueskyWidgetsConfigSchema.safeParse(["bsky-profile"]).success).toBe(
      false,
    );
    expect(
      BlueskyPluginConfigSchema.safeParse({
        user: "alice.bsky.social",
        widgets: ["bsky-profile", "bsky-posts"],
      }).success,
    ).toBe(false);
    expect(
      BlueskyPluginConfigSchema.safeParse({
        user: "alice.bsky.social",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      BlueskyPluginConfigSchema.safeParse({
        user: "alice.bsky.social",
        widgets: { "bsky-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the schema from the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "bluesky.ts"), "utf8");
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.[jt]s)?["']/);
    expect(catalogSource).not.toMatch(/packages\/core\/src\/types/);
    expect(typesSource).toContain("BlueskyPluginConfigSchema");
    expect(typesSource).toContain("catalog/bluesky");
  });
});
