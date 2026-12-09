import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MASTODON_AUTH,
  MASTODON_DEFAULT_WIDGET_IDS,
  MASTODON_FAIL_WIDGET_STATUSES,
  MASTODON_IDENTITY_KEY,
  MASTODON_INTEGRATION_ID,
  MASTODON_LOOKUP_PATH,
  MASTODON_MAX_BYTES,
  MASTODON_MAX_REDIRECTS,
  MASTODON_MISSING_TOKEN_OUTCOME,
  MASTODON_PLUGIN_ID,
  MASTODON_REDIRECT,
  MASTODON_TIMEOUT_MS,
  MASTODON_USER_AGENT,
  MASTODON_WIDGET_IDS,
  MASTODON_WIDGET_INTEGRATIONS,
  MastodonPluginConfigSchema,
  MastodonWidgetsConfigSchema,
} from "./mastodon.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("mastodon catalog", () => {
  it("registers auth none, mastodon-profile default, and a required host", () => {
    expect(MASTODON_PLUGIN_ID).toBe("mastodon");
    expect(MASTODON_AUTH).toBe("none");
    expect(MASTODON_INTEGRATION_ID).toBe("mastodon");
    expect(MASTODON_IDENTITY_KEY).toBe("user");
    expect(MASTODON_WIDGET_IDS).toEqual(["mastodon-profile", "mastodon-posts"]);
    expect(MASTODON_DEFAULT_WIDGET_IDS).toEqual(["mastodon-profile"]);
    expect(MASTODON_DEFAULT_WIDGET_IDS).not.toContain("mastodon-posts");
    expect(MASTODON_WIDGET_INTEGRATIONS["mastodon-profile"]).toEqual([
      "mastodon",
    ]);
    expect(MASTODON_WIDGET_INTEGRATIONS["mastodon-posts"]).toEqual([
      "mastodon",
    ]);
    expect(MASTODON_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(MASTODON_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(MASTODON_USER_AGENT).toBe("profile-bits");
    expect(MASTODON_LOOKUP_PATH).toBe("/api/v1/accounts/lookup");
    expect(MASTODON_TIMEOUT_MS).toBe(10_000);
    expect(MASTODON_MAX_BYTES).toBe(1_048_576);
    expect(MASTODON_MAX_REDIRECTS).toBe(5);
    expect(MASTODON_REDIRECT).toBe("manual");
    expect(MASTODON_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and host and applies widget filename and animate defaults", () => {
    expect(
      MastodonPluginConfigSchema.parse({
        user: "Gargron",
        host: "mastodon.social",
      }),
    ).toEqual({ user: "Gargron", host: "mastodon.social" });
    const parsed = MastodonPluginConfigSchema.parse({
      user: " Gargron ",
      host: " mastodon.social ",
      widgets: {
        "mastodon-profile": {},
        "mastodon-posts": { filename: "posts", animate: true },
      },
    });
    expect(parsed.user).toBe("Gargron");
    expect(parsed.host).toBe("mastodon.social");
    expect(parsed.widgets?.["mastodon-profile"]).toEqual({
      filename: "mastodon-profile",
      animate: false,
    });
    expect(parsed.widgets?.["mastodon-posts"]).toEqual({
      filename: "posts",
      animate: true,
    });
  });

  it("rejects an empty identity, a url host, unknown keys, and an id list", () => {
    expect(Object.keys(MastodonPluginConfigSchema.shape)).toEqual([
      "user",
      "host",
      "widgets",
    ]);
    expect(MastodonPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({ user: "Gargron" }).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "",
        host: "mastodon.social",
      }).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "Gargron",
        host: "http://mastodon.social",
      }).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "Gargron",
        host: "mastodon.social",
        token_env: "MASTODON_TOKEN",
      }).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "Gargron",
        host: "mastodon.social",
        widgets: ["mastodon-profile"],
      }).success,
    ).toBe(false);
    expect(
      MastodonWidgetsConfigSchema.safeParse(["mastodon-profile"]).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "Gargron",
        host: "mastodon.social",
        widgets: { feed: {} },
      }).success,
    ).toBe(false);
    expect(
      MastodonPluginConfigSchema.safeParse({
        user: "Gargron",
        host: "mastodon.social",
        widgets: { "mastodon-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("keeps the object schema inside the catalog module", () => {
    const catalogSource = readFileSync(join(catalogDir, "mastodon.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("FIRST_PARTY");
  });
});
