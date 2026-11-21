import * as z from "zod";

/**
 * AniList pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GraphQL POST https://graphql.anilist.co. Cache key is
 * JSON.stringify({ query, variables }). redirect: "error".
 */

export const ANILIST_PLUGIN_ID = "anilist" as const;
export const ANILIST_INTEGRATION_ID = "anilist" as const;
export const ANILIST_AUTH = "none" as const;
export const ANILIST_IDENTITY_KEY = "user" as const;
export const ANILIST_WIDGET_IDS = [
  "anilist-overview",
  "anilist-activity",
] as const;
export const ANILIST_DEFAULT_WIDGET_IDS = ["anilist-overview"] as const;
export const ANILIST_MISSING_TOKEN_OUTCOME = "render" as const;

export const ANILIST_WIDGET_INTEGRATIONS = {
  "anilist-overview": [ANILIST_INTEGRATION_ID],
  "anilist-activity": [ANILIST_INTEGRATION_ID],
} as const;

export const ANILIST_ORIGIN = "https://graphql.anilist.co";
export const ANILIST_GRAPHQL_URL = ANILIST_ORIGIN;
export const ANILIST_USER_AGENT = "profile-bits";
export const ANILIST_TIMEOUT_MS = 10_000;
export const ANILIST_MAX_BYTES = 1_048_576;
export const ANILIST_REDIRECT = "error" as const;
export const ANILIST_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const ANILIST_OVERVIEW_FILENAME_DEFAULT = "anilist-overview";
export const ANILIST_ACTIVITY_FILENAME_DEFAULT = "anilist-activity";
export const ANILIST_ANIMATE_DEFAULT = false;

export const AnilistOverviewOptionsSchema = z.strictObject({
  filename: z.string().default(ANILIST_OVERVIEW_FILENAME_DEFAULT),
  animate: z.boolean().default(ANILIST_ANIMATE_DEFAULT),
});
export type AnilistOverviewOptions = z.infer<
  typeof AnilistOverviewOptionsSchema
>;

export const AnilistActivityOptionsSchema = z.strictObject({
  filename: z.string().default(ANILIST_ACTIVITY_FILENAME_DEFAULT),
  animate: z.boolean().default(ANILIST_ANIMATE_DEFAULT),
});
export type AnilistActivityOptions = z.infer<
  typeof AnilistActivityOptionsSchema
>;

export const AnilistWidgetsConfigSchema = z.strictObject({
  "anilist-overview": AnilistOverviewOptionsSchema.optional(),
  "anilist-activity": AnilistActivityOptionsSchema.optional(),
});
export type AnilistWidgetsConfig = z.infer<typeof AnilistWidgetsConfigSchema>;

/** Yaml `plugins.anilist`. Identity key is `user`. */
export const AnilistPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  widgets: AnilistWidgetsConfigSchema.optional(),
});
export type AnilistPluginConfig = z.infer<typeof AnilistPluginConfigSchema>;
