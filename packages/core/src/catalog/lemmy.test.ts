import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  LEMMY_AUTH,
  LEMMY_DEFAULT_WIDGET_IDS,
  LEMMY_FAIL_WIDGET_STATUSES,
  LEMMY_IDENTITY_KEY,
  LEMMY_INTEGRATION_ID,
  LEMMY_MAX_BYTES,
  LEMMY_MAX_REDIRECTS,
  LEMMY_MISSING_TOKEN_OUTCOME,
  LEMMY_PLUGIN_ID,
  LEMMY_REDIRECT,
  LEMMY_TIMEOUT_MS,
  LEMMY_USER_AGENT,
  LEMMY_USER_PATH,
  LEMMY_WIDGET_IDS,
  LEMMY_WIDGET_INTEGRATIONS,
  LemmyPluginConfigSchema,
  LemmyWidgetsConfigSchema,
} from "./lemmy.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("lemmy catalog", () => {
  it("registers auth none, lemmy-profile default, and a required host", () => {
    expect(LEMMY_PLUGIN_ID).toBe("lemmy");
    expect(LEMMY_AUTH).toBe("none");
    expect(LEMMY_INTEGRATION_ID).toBe("lemmy");
    expect(LEMMY_IDENTITY_KEY).toBe("user");
    expect(LEMMY_WIDGET_IDS).toEqual(["lemmy-profile", "lemmy-posts"]);
    expect(LEMMY_DEFAULT_WIDGET_IDS).toEqual(["lemmy-profile"]);
    expect(LEMMY_DEFAULT_WIDGET_IDS).not.toContain("lemmy-posts");
    expect(LEMMY_WIDGET_INTEGRATIONS["lemmy-profile"]).toEqual(["lemmy"]);
    expect(LEMMY_WIDGET_INTEGRATIONS["lemmy-posts"]).toEqual(["lemmy"]);
    expect(LEMMY_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(LEMMY_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(LEMMY_USER_AGENT).toBe("profile-bits");
    expect(LEMMY_USER_PATH).toBe("/api/v3/user");
    expect(LEMMY_TIMEOUT_MS).toBe(10_000);
    expect(LEMMY_MAX_BYTES).toBe(1_048_576);
    expect(LEMMY_MAX_REDIRECTS).toBe(5);
    expect(LEMMY_REDIRECT).toBe("manual");
    expect(LEMMY_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and host and applies widget filename and animate defaults", () => {
    expect(
      LemmyPluginConfigSchema.parse({ user: "dessalines", host: "lemmy.ml" }),
    ).toEqual({ user: "dessalines", host: "lemmy.ml" });
    const parsed = LemmyPluginConfigSchema.parse({
      user: " dessalines ",
      host: " lemmy.ml ",
      widgets: {
        "lemmy-profile": {},
        "lemmy-posts": { filename: "posts", animate: true },
      },
    });
    expect(parsed.widgets?.["lemmy-profile"]).toEqual({
      filename: "lemmy-profile",
      animate: false,
    });
    expect(parsed.widgets?.["lemmy-posts"]).toEqual({
      filename: "posts",
      animate: true,
    });
  });

  it("rejects an empty identity, a url host, unknown keys, and an id list", () => {
    expect(Object.keys(LemmyPluginConfigSchema.shape)).toEqual([
      "user",
      "host",
      "widgets",
    ]);
    expect(LemmyPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      LemmyPluginConfigSchema.safeParse({ user: "dessalines" }).success,
    ).toBe(false);
    expect(
      LemmyPluginConfigSchema.safeParse({ user: "", host: "lemmy.ml" }).success,
    ).toBe(false);
    expect(
      LemmyPluginConfigSchema.safeParse({
        user: "dessalines",
        host: "http://lemmy.ml",
      }).success,
    ).toBe(false);
    expect(
      LemmyPluginConfigSchema.safeParse({
        user: "dessalines",
        host: "lemmy.ml",
        widgets: ["lemmy-profile"],
      }).success,
    ).toBe(false);
    expect(LemmyWidgetsConfigSchema.safeParse(["lemmy-profile"]).success).toBe(
      false,
    );
    expect(
      LemmyPluginConfigSchema.safeParse({
        user: "dessalines",
        host: "lemmy.ml",
        widgets: { "lemmy-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "lemmy.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
