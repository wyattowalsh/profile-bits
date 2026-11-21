import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ATCODER_AUTH,
  ATCODER_DEFAULT_WIDGET_IDS,
  ATCODER_FAIL_WIDGET_STATUSES,
  ATCODER_HOST,
  ATCODER_IDENTITY_KEY,
  ATCODER_INTEGRATION_ID,
  ATCODER_MAX_BYTES,
  ATCODER_MISSING_TOKEN_OUTCOME,
  ATCODER_ORIGIN,
  ATCODER_PLUGIN_ID,
  ATCODER_REDIRECT,
  ATCODER_TIMEOUT_MS,
  ATCODER_USER_AGENT,
  ATCODER_WIDGET_IDS,
  ATCODER_WIDGET_INTEGRATIONS,
  AtcoderPluginConfigSchema,
  AtcoderWidgetsConfigSchema,
} from "./atcoder.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("atcoder catalog", () => {
  it("registers auth none, atcoder-rating default, and the atcoder integration", () => {
    expect(ATCODER_PLUGIN_ID).toBe("atcoder");
    expect(ATCODER_AUTH).toBe("none");
    expect(ATCODER_INTEGRATION_ID).toBe("atcoder");
    expect(ATCODER_IDENTITY_KEY).toBe("user");
    expect(ATCODER_WIDGET_IDS).toEqual(["atcoder-rating", "atcoder-history"]);
    expect(ATCODER_DEFAULT_WIDGET_IDS).toEqual(["atcoder-rating"]);
    expect(ATCODER_DEFAULT_WIDGET_IDS).not.toContain("atcoder-history");
    expect(ATCODER_WIDGET_INTEGRATIONS["atcoder-rating"]).toEqual(["atcoder"]);
    expect(ATCODER_WIDGET_INTEGRATIONS["atcoder-history"]).toEqual(["atcoder"]);
    expect(ATCODER_MISSING_TOKEN_OUTCOME).toBe("render");
    expect(ATCODER_MISSING_TOKEN_OUTCOME).not.toBe("fail_job");
    expect(ATCODER_ORIGIN).toBe("https://atcoder.jp");
    expect(ATCODER_HOST).toBe("atcoder.jp");
    expect(ATCODER_USER_AGENT).toBe("profile-bits");
    expect(ATCODER_TIMEOUT_MS).toBe(10_000);
    expect(ATCODER_MAX_BYTES).toBe(1_048_576);
    expect(ATCODER_REDIRECT).toBe("error");
    expect(ATCODER_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("parses user and applies widget filename and animate defaults", () => {
    expect(AtcoderPluginConfigSchema.parse({ user: "tourist" })).toEqual({
      user: "tourist",
    });
    const parsed = AtcoderPluginConfigSchema.parse({
      user: "tourist",
      widgets: {
        "atcoder-rating": {},
        "atcoder-history": { filename: "history", animate: true },
      },
    });
    expect(parsed.widgets?.["atcoder-rating"]).toEqual({
      filename: "atcoder-rating",
      animate: false,
    });
    expect(parsed.widgets?.["atcoder-history"]).toEqual({
      filename: "history",
      animate: true,
    });
  });

  it("rejects an empty user, unknown keys, an id list, and unknown widget options", () => {
    expect(Object.keys(AtcoderPluginConfigSchema.shape)).toEqual([
      "user",
      "widgets",
    ]);
    expect(AtcoderPluginConfigSchema.safeParse({}).success).toBe(false);
    expect(AtcoderPluginConfigSchema.safeParse({ user: "" }).success).toBe(
      false,
    );
    expect(
      AtcoderPluginConfigSchema.safeParse({ user: "tourist", token: "x" })
        .success,
    ).toBe(false);
    expect(
      AtcoderPluginConfigSchema.safeParse({
        user: "tourist",
        url: "https://atcoder.jp",
      }).success,
    ).toBe(false);
    expect(
      AtcoderPluginConfigSchema.safeParse({ user: "tourist", headers: {} })
        .success,
    ).toBe(false);
    expect(
      AtcoderPluginConfigSchema.safeParse({ user: "tourist", bits: ["Rank"] })
        .success,
    ).toBe(false);
    expect(
      AtcoderPluginConfigSchema.safeParse({
        user: "tourist",
        widgets: ["atcoder-rating"],
      }).success,
    ).toBe(false);
    expect(AtcoderWidgetsConfigSchema.safeParse(["atcoder-rating"]).success).toBe(
      false,
    );
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(join(catalogDir, "atcoder.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
  });
});
