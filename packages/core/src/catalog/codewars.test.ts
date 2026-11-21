import { describe, expect, it } from "vitest";
import {
  CODEWARS_AUTH,
  CODEWARS_FAIL_WIDGET_STATUSES,
  CODEWARS_IDENTITY_KEY,
  CODEWARS_INTEGRATION_ID,
  CODEWARS_MAX_BYTES,
  CODEWARS_PACK_DEFAULT_WIDGETS,
  CODEWARS_PLUGIN_ID,
  CODEWARS_REDIRECT,
  CODEWARS_TIMEOUT_MS,
  CODEWARS_USERS_URL,
  CODEWARS_WIDGET_IDS,
  CODEWARS_WIDGET_INTEGRATIONS,
  CodewarsPluginConfigSchema,
} from "./codewars.js";

describe("codewars catalog", () => {
  it("declares auth none, identity user, and the public user URL", () => {
    expect(CODEWARS_PLUGIN_ID).toBe("codewars");
    expect(CODEWARS_INTEGRATION_ID).toBe("codewars");
    expect(CODEWARS_AUTH).toBe("none");
    expect(CODEWARS_IDENTITY_KEY).toBe("user");
    expect(CODEWARS_USERS_URL).toBe("https://www.codewars.com/api/v1/users/");
    expect(CODEWARS_TIMEOUT_MS).toBe(10_000);
    expect(CODEWARS_MAX_BYTES).toBe(1_048_576);
    expect(CODEWARS_REDIRECT).toBe("error");
    expect(CODEWARS_FAIL_WIDGET_STATUSES).toEqual([404, 401, 403, 429]);
  });

  it("defaults the pack to codewars-honor on the codewars integration", () => {
    expect(CODEWARS_WIDGET_IDS).toEqual(["codewars-honor", "codewars-kata"]);
    expect(CODEWARS_PACK_DEFAULT_WIDGETS).toEqual(["codewars-honor"]);
    expect(CODEWARS_PACK_DEFAULT_WIDGETS).not.toContain("codewars-kata");
    expect(CODEWARS_WIDGET_INTEGRATIONS["codewars-honor"]).toEqual([
      "codewars",
    ]);
    expect(CODEWARS_WIDGET_INTEGRATIONS["codewars-kata"]).toEqual(["codewars"]);
  });

  it("accepts user plus optional filename and animate", () => {
    expect(CodewarsPluginConfigSchema.parse({})).toEqual({});
    expect(CodewarsPluginConfigSchema.parse({ user: "some_user" })).toEqual({
      user: "some_user",
    });
    expect(
      CodewarsPluginConfigSchema.parse({
        user: "some_user",
        widgets: {
          "codewars-honor": { filename: "honor", animate: false },
          "codewars-kata": { animate: true },
        },
      }),
    ).toEqual({
      user: "some_user",
      widgets: {
        "codewars-honor": { filename: "honor", animate: false },
        "codewars-kata": { animate: true },
      },
    });
    expect(
      CodewarsPluginConfigSchema.parse({
        widgets: { "codewars-honor": {}, "codewars-kata": {} },
      }),
    ).toEqual({
      widgets: { "codewars-honor": {}, "codewars-kata": {} },
    });
  });

  it("rejects unknown keys, an empty user, and extra widget options", () => {
    expect(() => CodewarsPluginConfigSchema.parse({ username: "a" })).toThrow();
    expect(() => CodewarsPluginConfigSchema.parse({ user: "" })).toThrow();
    expect(() =>
      CodewarsPluginConfigSchema.parse({ user: "a", token_env: "X" }),
    ).toThrow();
    expect(() =>
      CodewarsPluginConfigSchema.parse({
        widgets: { "codewars-honor": { limit: 3 } },
      }),
    ).toThrow();
    expect(() =>
      CodewarsPluginConfigSchema.parse({ widgets: { honor: {} } }),
    ).toThrow();
  });
});
