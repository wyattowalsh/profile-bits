import { describe, expect, it } from "vitest";
import {
  CRATES_AUTH,
  CRATES_CRATES_URL,
  CRATES_FAIL_WIDGET_STATUSES,
  CRATES_IDENTITY_KEY,
  CRATES_INTEGRATION_ID,
  CRATES_MAX_BYTES,
  CRATES_PACK_DEFAULT_WIDGETS,
  CRATES_PLUGIN_ID,
  CRATES_REDIRECT,
  CRATES_TIMEOUT_MS,
  CRATES_WIDGET_IDS,
  CRATES_WIDGET_INTEGRATIONS,
  CratesPluginConfigSchema,
} from "./crates.js";

describe("crates catalog", () => {
  it("declares auth none, identity package, and the public crate URL", () => {
    expect(CRATES_PLUGIN_ID).toBe("crates");
    expect(CRATES_INTEGRATION_ID).toBe("crates");
    expect(CRATES_AUTH).toBe("none");
    expect(CRATES_IDENTITY_KEY).toBe("package");
    expect(CRATES_IDENTITY_KEY).not.toBe("user");
    expect(CRATES_CRATES_URL).toBe("https://crates.io/api/v1/crates/");
    expect(CRATES_TIMEOUT_MS).toBe(10_000);
    expect(CRATES_MAX_BYTES).toBe(1_048_576);
    expect(CRATES_REDIRECT).toBe("error");
    expect(CRATES_FAIL_WIDGET_STATUSES).toEqual([404, 401, 403, 429]);
  });

  it("defaults the pack to crates-downloads on the crates integration", () => {
    expect(CRATES_WIDGET_IDS).toEqual(["crates-downloads", "crates-crate"]);
    expect(CRATES_PACK_DEFAULT_WIDGETS).toEqual(["crates-downloads"]);
    expect(CRATES_PACK_DEFAULT_WIDGETS).not.toContain("crates-crate");
    expect(CRATES_WIDGET_INTEGRATIONS["crates-downloads"]).toEqual(["crates"]);
    expect(CRATES_WIDGET_INTEGRATIONS["crates-crate"]).toEqual(["crates"]);
  });

  it("accepts package plus optional filename and animate", () => {
    expect(CratesPluginConfigSchema.parse({})).toEqual({});
    expect(CratesPluginConfigSchema.parse({ package: "serde" })).toEqual({
      package: "serde",
    });
    expect(
      CratesPluginConfigSchema.parse({
        package: "serde",
        widgets: {
          "crates-downloads": { filename: "downloads", animate: false },
          "crates-crate": { animate: true },
        },
      }),
    ).toEqual({
      package: "serde",
      widgets: {
        "crates-downloads": { filename: "downloads", animate: false },
        "crates-crate": { animate: true },
      },
    });
    expect(
      CratesPluginConfigSchema.parse({
        widgets: { "crates-downloads": {}, "crates-crate": {} },
      }),
    ).toEqual({
      widgets: { "crates-downloads": {}, "crates-crate": {} },
    });
  });

  it("rejects user, unknown keys, an empty package, and extra widget options", () => {
    expect(() => CratesPluginConfigSchema.parse({ user: "serde" })).toThrow();
    expect(() =>
      CratesPluginConfigSchema.parse({ package: "serde", user: "serde" }),
    ).toThrow();
    expect(() =>
      CratesPluginConfigSchema.parse({ username: "serde" }),
    ).toThrow();
    expect(() => CratesPluginConfigSchema.parse({ package: "" })).toThrow();
    expect(() =>
      CratesPluginConfigSchema.parse({ package: "serde", token_env: "X" }),
    ).toThrow();
    expect(() =>
      CratesPluginConfigSchema.parse({
        widgets: { "crates-downloads": { limit: 3 } },
      }),
    ).toThrow();
    expect(() =>
      CratesPluginConfigSchema.parse({ widgets: { downloads: {} } }),
    ).toThrow();
  });
});
