import * as z from "zod";

/**
 * Last.fm pack catalog. This module does not import `types.ts`.
 * Auth is required query-key (`api_key`). A missing token is `fail_job`
 * before any request. GET https://ws.audioscrobbler.com/2.0/
 */

export const LASTFM_PLUGIN_ID = "lastfm" as const;
export const LASTFM_INTEGRATION_ID = "lastfm" as const;
export const LASTFM_AUTH = "required" as const;
export const LASTFM_IDENTITY_KEY = "user" as const;
export const LASTFM_WIDGET_IDS = [
  "lastfm-scrobbles",
  "lastfm-artists",
] as const;
export const LASTFM_DEFAULT_WIDGET_IDS = ["lastfm-scrobbles"] as const;
export const LASTFM_MISSING_TOKEN_OUTCOME = "fail_job" as const;

export const LASTFM_WIDGET_INTEGRATIONS = {
  "lastfm-scrobbles": [LASTFM_INTEGRATION_ID],
  "lastfm-artists": [LASTFM_INTEGRATION_ID],
} as const;

export const LASTFM_ORIGIN = "https://ws.audioscrobbler.com";
export const LASTFM_HOST = "ws.audioscrobbler.com";
export const LASTFM_PATH = "/2.0/";
export const LASTFM_RECENT_METHOD = "user.getrecenttracks";
export const LASTFM_ARTISTS_METHOD = "user.gettopartists";
export const LASTFM_USER_AGENT = "profile-bits";
export const LASTFM_TIMEOUT_MS = 10_000;
export const LASTFM_MAX_BYTES = 1_048_576;
export const LASTFM_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const LASTFM_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const LASTFM_SCROBBLES_FILENAME_DEFAULT = "lastfm-scrobbles";
export const LASTFM_ARTISTS_FILENAME_DEFAULT = "lastfm-artists";
export const LASTFM_ANIMATE_DEFAULT = false;

export const LastfmScrobblesOptionsSchema = z.strictObject({
  filename: z.string().default(LASTFM_SCROBBLES_FILENAME_DEFAULT),
  animate: z.boolean().default(LASTFM_ANIMATE_DEFAULT),
});
export type LastfmScrobblesOptions = z.infer<
  typeof LastfmScrobblesOptionsSchema
>;

export const LastfmArtistsOptionsSchema = z.strictObject({
  filename: z.string().default(LASTFM_ARTISTS_FILENAME_DEFAULT),
  animate: z.boolean().default(LASTFM_ANIMATE_DEFAULT),
});
export type LastfmArtistsOptions = z.infer<typeof LastfmArtistsOptionsSchema>;

export const LastfmWidgetsConfigSchema = z.strictObject({
  "lastfm-scrobbles": LastfmScrobblesOptionsSchema.optional(),
  "lastfm-artists": LastfmArtistsOptionsSchema.optional(),
});
export type LastfmWidgetsConfig = z.infer<typeof LastfmWidgetsConfigSchema>;

/** Yaml `plugins.lastfm`. Identity key is `user`. Token is `api_key`, not yaml. */
export const LastfmPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  token_env: z.string().trim().min(1).optional(),
  widgets: LastfmWidgetsConfigSchema.optional(),
});
export type LastfmPluginConfig = z.infer<typeof LastfmPluginConfigSchema>;
