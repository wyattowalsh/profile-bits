import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DISCOGS_ACCEPT,
  DISCOGS_AUTH,
  DISCOGS_AUTH_SCHEME,
  DISCOGS_DEFAULT_WIDGET_IDS,
  DISCOGS_FAIL_WIDGET_STATUSES,
  DISCOGS_IDENTITY_KEY,
  DISCOGS_INTEGRATION_ID,
  DISCOGS_MAX_BYTES,
  DISCOGS_MISSING_TOKEN_OUTCOME,
  DISCOGS_PLUGIN_ID,
  DISCOGS_REDIRECT,
  DISCOGS_TIMEOUT_MS,
  DISCOGS_TOKEN_PARAM,
  DISCOGS_USER_AGENT,
  DISCOGS_USERS_URL,
  DISCOGS_WIDGET_IDS,
  DISCOGS_WIDGET_INTEGRATIONS,
  DiscogsPluginConfigSchema,
  DiscogsWidgetsConfigSchema,
} from "./discogs.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("discogs catalog", () => {
  it("registers required query-key, discogs-profile default, and the discogs integration", () => {
    expect(DISCOGS_PLUGIN_ID).toBe("discogs");
    expect(DISCOGS_AUTH).toBe("required");
    expect(DISCOGS_AUTH_SCHEME).toBe("query-key");
    expect(DISCOGS_TOKEN_PARAM).toBe("token");
    expect(DISCOGS_INTEGRATION_ID).toBe("discogs");
    expect(DISCOGS_IDENTITY_KEY).toBe("id");
    expect(DISCOGS_WIDGET_IDS).toEqual([
      "discogs-profile",
      "discogs-collection",
    ]);
    expect(DISCOGS_WIDGET_IDS).toHaveLength(2);
    expect(DISCOGS_DEFAULT_WIDGET_IDS).toEqual(["discogs-profile"]);
    expect(DISCOGS_DEFAULT_WIDGET_IDS).not.toContain("discogs-collection");
    expect(DISCOGS_WIDGET_INTEGRATIONS["discogs-profile"]).toEqual(["discogs"]);
    expect(DISCOGS_WIDGET_INTEGRATIONS["discogs-collection"]).toEqual([
      "discogs",
    ]);
    expect(DISCOGS_MISSING_TOKEN_OUTCOME).toBe("fail_job");
    expect(DISCOGS_USER_AGENT).toBe("profile-bits");
    expect(DISCOGS_ACCEPT).toBe("application/json");
    expect(DISCOGS_USERS_URL).toBe("https://api.discogs.com/users/");
    expect(DISCOGS_TIMEOUT_MS).toBe(10_000);
    expect(DISCOGS_MAX_BYTES).toBe(1_048_576);
    expect(DISCOGS_REDIRECT).toBe("error");
    expect(DISCOGS_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses id and optional token_env without a token value", () => {
    expect(DiscogsPluginConfigSchema.parse({ id: "collector" })).toEqual({
      id: "collector",
    });
    const parsed = DiscogsPluginConfigSchema.parse({
      id: "collector",
      token_env: "DISCOGS_TOKEN",
      widgets: {
        "discogs-profile": {},
        "discogs-collection": { filename: "collection", animate: true },
      },
    });
    expect(parsed.token_env).toBe("DISCOGS_TOKEN");
    expect(parsed.widgets?.["discogs-profile"]).toEqual({
      filename: "discogs-profile",
      animate: false,
    });
    expect(parsed.widgets?.["discogs-collection"]).toEqual({
      filename: "collection",
      animate: true,
    });
  });

  it("rejects an empty id, a token value, an id list, and a bad token_env", () => {
    expect(Object.keys(DiscogsPluginConfigSchema.shape)).toEqual([
      "id",
      "token_env",
      "widgets",
    ]);
    expect(DiscogsPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(DiscogsPluginConfigSchema.safeParse({ id: "" }).success).toBe(false);
    expect(
      DiscogsPluginConfigSchema.safeParse({ id: "collector", token: "secret" })
        .success,
    ).toBe(false);
    expect(
      DiscogsPluginConfigSchema.safeParse({
        id: "collector",
        token_env: "not a name",
      }).success,
    ).toBe(false);
    expect(
      DiscogsPluginConfigSchema.safeParse({
        id: "collector",
        token_env: "INPUT_DISCOGS_TOKEN",
      }).success,
    ).toBe(false);
    expect(
      DiscogsPluginConfigSchema.safeParse({
        id: "collector",
        widgets: ["discogs-profile"],
      }).success,
    ).toBe(false);
    expect(
      DiscogsWidgetsConfigSchema.safeParse(["discogs-profile"]).success,
    ).toBe(false);
    expect(
      DiscogsPluginConfigSchema.safeParse({
        id: "collector",
        widgets: { "discogs-profile": { limit: 3 } },
      }).success,
    ).toBe(false);
  });

  it("does not import types.ts and keeps widgets an object", () => {
    const catalogSource = readFileSync(join(catalogDir, "discogs.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toContain("Bearer");
  });
});
