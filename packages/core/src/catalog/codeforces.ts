import * as z from "zod";

/**
 * Codeforces pack catalog. `types.ts` imports this module. This module does
 * not import `types.ts`. Auth is none: a missing token is not `fail_job`.
 * GET https://codeforces.com/api/user.info?handles={user}
 * GET https://codeforces.com/api/user.rating?handle={user}
 */

export const CODEFORCES_PLUGIN_ID = "codeforces" as const;
export const CODEFORCES_INTEGRATION_ID = "codeforces" as const;
export const CODEFORCES_AUTH = "none" as const;
/** Yaml / client identity field. The API query parameter is the handle. */
export const CODEFORCES_IDENTITY_KEY = "user" as const;
export const CODEFORCES_WIDGET_IDS = [
  "codeforces-rating",
  "codeforces-contests",
] as const;
export const CODEFORCES_DEFAULT_WIDGET_IDS = ["codeforces-rating"] as const;
export const CODEFORCES_MISSING_TOKEN_OUTCOME = "render" as const;

export const CODEFORCES_WIDGET_INTEGRATIONS = {
  "codeforces-rating": [CODEFORCES_INTEGRATION_ID],
  "codeforces-contests": [CODEFORCES_INTEGRATION_ID],
} as const;

export const CODEFORCES_ORIGIN = "https://codeforces.com";
export const CODEFORCES_USER_INFO_PATH = "/api/user.info";
export const CODEFORCES_USER_RATING_PATH = "/api/user.rating";
export const CODEFORCES_USER_INFO_URL = `${CODEFORCES_ORIGIN}${CODEFORCES_USER_INFO_PATH}`;
export const CODEFORCES_USER_RATING_URL = `${CODEFORCES_ORIGIN}${CODEFORCES_USER_RATING_PATH}`;
export const CODEFORCES_USER_AGENT = "profile-bits";
export const CODEFORCES_TIMEOUT_MS = 10_000;
export const CODEFORCES_MAX_BYTES = 1_048_576;
export const CODEFORCES_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const CODEFORCES_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const CODEFORCES_RATING_FILENAME_DEFAULT = "codeforces-rating";
export const CODEFORCES_CONTESTS_FILENAME_DEFAULT = "codeforces-contests";
export const CODEFORCES_ANIMATE_DEFAULT = false;

export const CodeforcesRatingOptionsSchema = z.strictObject({
  filename: z.string().default(CODEFORCES_RATING_FILENAME_DEFAULT),
  animate: z.boolean().default(CODEFORCES_ANIMATE_DEFAULT),
});
export type CodeforcesRatingOptions = z.infer<
  typeof CodeforcesRatingOptionsSchema
>;

export const CodeforcesContestsOptionsSchema = z.strictObject({
  filename: z.string().default(CODEFORCES_CONTESTS_FILENAME_DEFAULT),
  animate: z.boolean().default(CODEFORCES_ANIMATE_DEFAULT),
});
export type CodeforcesContestsOptions = z.infer<
  typeof CodeforcesContestsOptionsSchema
>;

export const CodeforcesWidgetsConfigSchema = z.strictObject({
  "codeforces-rating": CodeforcesRatingOptionsSchema.optional(),
  "codeforces-contests": CodeforcesContestsOptionsSchema.optional(),
});
export type CodeforcesWidgetsConfig = z.infer<
  typeof CodeforcesWidgetsConfigSchema
>;

/** Yaml `plugins.codeforces`. Identity key is `user` (Codeforces handle). */
export const CodeforcesPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: CodeforcesWidgetsConfigSchema.optional(),
});
export type CodeforcesPluginConfig = z.infer<
  typeof CodeforcesPluginConfigSchema
>;
