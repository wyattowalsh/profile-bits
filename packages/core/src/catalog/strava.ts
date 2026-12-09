import * as z from "zod";

/**
 * Strava pack catalog. This module does not import `types.ts`.
 * Auth is required oauth-refresh. A missing token, client id, or client
 * secret is `fail_job` before any request. Yaml has no identity field.
 * POST https://www.strava.com/oauth/token
 * GET https://www.strava.com/api/v3/athlete
 * GET https://www.strava.com/api/v3/athlete/activities
 */

export const STRAVA_PLUGIN_ID = "strava" as const;
export const STRAVA_INTEGRATION_ID = "strava" as const;
export const STRAVA_AUTH = "required" as const;
export const STRAVA_WIDGET_IDS = [
  "strava-activities",
  "strava-totals",
] as const;
export const STRAVA_DEFAULT_WIDGET_IDS = ["strava-activities"] as const;
export const STRAVA_MISSING_TOKEN_OUTCOME = "fail_job" as const;

export const STRAVA_WIDGET_INTEGRATIONS = {
  "strava-activities": [STRAVA_INTEGRATION_ID],
  "strava-totals": [STRAVA_INTEGRATION_ID],
} as const;

export const STRAVA_ORIGIN = "https://www.strava.com";
export const STRAVA_HOST = "www.strava.com";
export const STRAVA_TOKEN_PATH = "/oauth/token";
export const STRAVA_ATHLETE_PATH = "/api/v3/athlete";
export const STRAVA_ACTIVITIES_PATH = "/api/v3/athlete/activities";
export const STRAVA_TOKEN_URL = `${STRAVA_ORIGIN}${STRAVA_TOKEN_PATH}`;
export const STRAVA_ATHLETE_URL = `${STRAVA_ORIGIN}${STRAVA_ATHLETE_PATH}`;
export const STRAVA_ACTIVITIES_URL = `${STRAVA_ORIGIN}${STRAVA_ACTIVITIES_PATH}`;
export const STRAVA_USER_AGENT = "profile-bits";
export const STRAVA_TIMEOUT_MS = 10_000;
export const STRAVA_MAX_BYTES = 1_048_576;
export const STRAVA_REDIRECT = "error" as const;
/** 401/403/404/429 on athlete data fail the widget. */
export const STRAVA_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const STRAVA_ACTIVITIES_FILENAME_DEFAULT = "strava-activities";
export const STRAVA_TOTALS_FILENAME_DEFAULT = "strava-totals";
export const STRAVA_ANIMATE_DEFAULT = false;

export const StravaActivitiesOptionsSchema = z.strictObject({
  filename: z.string().default(STRAVA_ACTIVITIES_FILENAME_DEFAULT),
  animate: z.boolean().default(STRAVA_ANIMATE_DEFAULT),
});
export type StravaActivitiesOptions = z.infer<
  typeof StravaActivitiesOptionsSchema
>;

export const StravaTotalsOptionsSchema = z.strictObject({
  filename: z.string().default(STRAVA_TOTALS_FILENAME_DEFAULT),
  animate: z.boolean().default(STRAVA_ANIMATE_DEFAULT),
});
export type StravaTotalsOptions = z.infer<typeof StravaTotalsOptionsSchema>;

export const StravaWidgetsConfigSchema = z.strictObject({
  "strava-activities": StravaActivitiesOptionsSchema.optional(),
  "strava-totals": StravaTotalsOptionsSchema.optional(),
});
export type StravaWidgetsConfig = z.infer<typeof StravaWidgetsConfigSchema>;

/** Yaml `plugins.strava`. No identity field. Optional `token_env` only. */
export const StravaPluginConfigSchema = z.strictObject({
  token_env: z.string().trim().min(1).optional(),
  widgets: StravaWidgetsConfigSchema.optional(),
});
export type StravaPluginConfig = z.infer<typeof StravaPluginConfigSchema>;
