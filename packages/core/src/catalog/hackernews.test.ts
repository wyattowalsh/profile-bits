import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HACKERNEWS_AUTH,
  HACKERNEWS_DEFAULT_WIDGET_IDS,
  HACKERNEWS_INTEGRATION_ID,
  HACKERNEWS_MISSING_TOKEN_OUTCOME,
  HACKERNEWS_WIDGET_IDS,
  HACKERNEWS_WIDGET_INTEGRATIONS,
  HackernewsPluginConfigSchema,
} from "./hackernews.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("hackernews catalog", () => {
  it("registers auth none, hn-karma default, and the hackernews integration", () => {
    expect(HACKERNEWS_AUTH).toBe("none");
    expect(HACKERNEWS_INTEGRATION_ID).toBe("hackernews");
    expect(HACKERNEWS_WIDGET_IDS).toEqual(["hn-karma", "hn-stories"]);
    expect(HACKERNEWS_DEFAULT_WIDGET_IDS).toEqual(["hn-karma"]);
    expect(HACKERNEWS_DEFAULT_WIDGET_IDS).not.toContain("hn-stories");
    expect(HACKERNEWS_WIDGET_INTEGRATIONS["hn-karma"]).toEqual(["hackernews"]);
    expect(HACKERNEWS_WIDGET_INTEGRATIONS["hn-stories"]).toEqual([
      "hackernews",
    ]);
    expect(HACKERNEWS_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(HACKERNEWS_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
  });

  it("parses user and applies widget filename and animate defaults", () => {
    const userOnly = HackernewsPluginConfigSchema.parse({ user: "pg" });
    expect(userOnly).toEqual({ user: "pg" });

    const parsed = HackernewsPluginConfigSchema.parse({
      user: "pg",
      widgets: {
        "hn-karma": {},
        "hn-stories": { filename: "stories", animate: true },
      },
    });
    expect(parsed.widgets?.["hn-karma"]).toEqual({
      filename: "hn-karma",
      animate: false,
    });
    expect(parsed.widgets?.["hn-stories"]).toEqual({
      filename: "stories",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, and unknown widget options", () => {
    expect(HackernewsPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(HackernewsPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      HackernewsPluginConfigSchema.safeParse({ user: "pg", token: "x" })
        .success,
    ).toBe(false);
    expect(
      HackernewsPluginConfigSchema.safeParse({
        user: "pg",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      HackernewsPluginConfigSchema.safeParse({
        user: "pg",
        widgets: { "hn-karma": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("registers the schema from the catalog module", () => {
    const catalogSource = readFileSync(
      join(catalogDir, "hackernews.ts"),
      "utf8",
    );
    const typesSource = readFileSync(join(catalogDir, "../types.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(typesSource).toContain("HackernewsPluginConfigSchema");
    expect(typesSource).toContain("catalog/hackernews");
  });
});
