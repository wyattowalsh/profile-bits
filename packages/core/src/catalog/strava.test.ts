import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  STRAVA_ACTIVITIES_URL,
  STRAVA_ATHLETE_URL,
  STRAVA_AUTH,
  STRAVA_DEFAULT_WIDGET_IDS,
  STRAVA_FAIL_WIDGET_STATUSES,
  STRAVA_HOST,
  STRAVA_INTEGRATION_ID,
  STRAVA_MAX_BYTES,
  STRAVA_MISSING_TOKEN_OUTCOME,
  STRAVA_PLUGIN_ID,
  STRAVA_REDIRECT,
  STRAVA_TIMEOUT_MS,
  STRAVA_TOKEN_URL,
  STRAVA_USER_AGENT,
  STRAVA_WIDGET_IDS,
  STRAVA_WIDGET_INTEGRATIONS,
  StravaPluginConfigSchema,
  StravaWidgetsConfigSchema,
} from "./strava.js";

const catalogDir = dirname(fileURLToPath(import.meta.url));

describe("strava catalog", () => {
  it("registers required oauth-refresh auth and the strava-activities default", () => {
    expect(STRAVA_PLUGIN_ID).toBe("strava");
    expect(STRAVA_AUTH).toBe("required");
    expect(STRAVA_INTEGRATION_ID).toBe("strava");
    expect(STRAVA_WIDGET_IDS).toEqual(["strava-activities", "strava-totals"]);
    expect(STRAVA_DEFAULT_WIDGET_IDS).toEqual(["strava-activities"]);
    expect(STRAVA_DEFAULT_WIDGET_IDS).not.toContain("strava-totals");
    expect(STRAVA_WIDGET_INTEGRATIONS["strava-activities"]).toEqual(["strava"]);
    expect(STRAVA_WIDGET_INTEGRATIONS["strava-totals"]).toEqual(["strava"]);
    expect(STRAVA_MISSING_TOKEN_OUTCOME).toBe("fail_job");
    expect(STRAVA_HOST).toBe("www.strava.com");
    expect(STRAVA_TOKEN_URL).toBe("https://www.strava.com/oauth/token");
    expect(STRAVA_ATHLETE_URL).toBe("https://www.strava.com/api/v3/athlete");
    expect(STRAVA_ACTIVITIES_URL).toBe(
      "https://www.strava.com/api/v3/athlete/activities",
    );
    expect(STRAVA_USER_AGENT).toBe("profile-bits");
    expect(STRAVA_TIMEOUT_MS).toBe(10_000);
    expect(STRAVA_MAX_BYTES).toBe(1_048_576);
    expect(STRAVA_REDIRECT).toBe("error");
    expect(STRAVA_FAIL_WIDGET_STATUSES).toEqual([401, 403, 404, 429]);
  });

  it("accepts widgets only and applies filename and animate defaults", () => {
    expect(StravaPluginConfigSchema.parse({})).toEqual({});
    const parsed = StravaPluginConfigSchema.parse({
      token_env: "STRAVA_TOKEN",
      widgets: {
        "strava-activities": {},
        "strava-totals": { filename: "totals", animate: true },
      },
    });
    expect(parsed.token_env).toBe("STRAVA_TOKEN");
    expect(parsed.widgets?.["strava-activities"]).toEqual({
      filename: "strava-activities",
      animate: false,
    });
    expect(parsed.widgets?.["strava-totals"]).toEqual({
      filename: "totals",
      animate: true,
    });
  });

  it("rejects identity fields, secrets, and an id list", () => {
    expect(Object.keys(StravaPluginConfigSchema.shape)).toEqual([
      "token_env",
      "widgets",
    ]);
    for (const identity of [
      { user: "ada" },
      { id: "1" },
      { package: "strava" },
      { channel: "ada" },
    ]) {
      expect(StravaPluginConfigSchema.safeParse(identity).success).toBe(false);
    }
    expect(
      StravaPluginConfigSchema.safeParse({ token: "refresh-secret" }).success,
    ).toBe(false);
    expect(
      StravaPluginConfigSchema.safeParse({ client_secret: "secret" }).success,
    ).toBe(false);
    expect(
      StravaPluginConfigSchema.safeParse({ url: "https://www.strava.com" })
        .success,
    ).toBe(false);
    expect(StravaPluginConfigSchema.safeParse({ headers: {} }).success).toBe(
      false,
    );
    expect(StravaPluginConfigSchema.safeParse({ bits: ["Stat"] }).success).toBe(
      false,
    );
    expect(
      StravaPluginConfigSchema.safeParse({
        widgets: ["strava-activities"],
      }).success,
    ).toBe(false);
    expect(
      StravaWidgetsConfigSchema.safeParse(["strava-activities"]).success,
    ).toBe(false);
  });

  it("does not import types.ts and does not declare widgets as an array", () => {
    const catalogSource = readFileSync(join(catalogDir, "strava.ts"), "utf8");
    expect(catalogSource).not.toMatch(/from ["']\.\.\/types(?:\.ts)?["']/);
    expect(catalogSource).not.toMatch(/@profile-bits\/core/);
    expect(catalogSource).not.toMatch(/widgets:\s*z\.array/);
    expect(catalogSource).toContain("z.strictObject");
    expect(catalogSource).not.toMatch(/\buser:\s*z\./);
  });
});
