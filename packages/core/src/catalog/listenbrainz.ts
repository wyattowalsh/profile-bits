import * as z from "zod";

/**
 * ListenBrainz pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.listenbrainz.org/1/user/{user}/listen-count
 * and https://api.listenbrainz.org/1/user/{user}/listens
 * redirect: "error".
 */

export const LISTENBRAINZ_PLUGIN_ID = "listenbrainz" as const;
export const LISTENBRAINZ_INTEGRATION_ID = "listenbrainz" as const;
export const LISTENBRAINZ_AUTH = "none" as const;
export const LISTENBRAINZ_IDENTITY_KEY = "user" as const;
export const LISTENBRAINZ_WIDGET_IDS = ["lb-listens", "lb-tracks"] as const;
export const LISTENBRAINZ_DEFAULT_WIDGET_IDS = ["lb-listens"] as const;
export const LISTENBRAINZ_MISSING_TOKEN_OUTCOME = "render" as const;

export const LISTENBRAINZ_WIDGET_INTEGRATIONS = {
  "lb-listens": [LISTENBRAINZ_INTEGRATION_ID],
  "lb-tracks": [LISTENBRAINZ_INTEGRATION_ID],
} as const;

export const LISTENBRAINZ_ORIGIN = "https://api.listenbrainz.org";
export const LISTENBRAINZ_USER_PREFIX = "/1/user";
export const LISTENBRAINZ_USER_AGENT = "profile-bits";
export const LISTENBRAINZ_TIMEOUT_MS = 10_000;
export const LISTENBRAINZ_MAX_BYTES = 1_048_576;
export const LISTENBRAINZ_REDIRECT = "error" as const;
export const LISTENBRAINZ_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const LB_LISTENS_FILENAME_DEFAULT = "lb-listens";
export const LB_TRACKS_FILENAME_DEFAULT = "lb-tracks";
export const LISTENBRAINZ_ANIMATE_DEFAULT = false;

export const LbListensOptionsSchema = z.strictObject({
  filename: z.string().default(LB_LISTENS_FILENAME_DEFAULT),
  animate: z.boolean().default(LISTENBRAINZ_ANIMATE_DEFAULT),
});
export type LbListensOptions = z.infer<typeof LbListensOptionsSchema>;

export const LbTracksOptionsSchema = z.strictObject({
  filename: z.string().default(LB_TRACKS_FILENAME_DEFAULT),
  animate: z.boolean().default(LISTENBRAINZ_ANIMATE_DEFAULT),
});
export type LbTracksOptions = z.infer<typeof LbTracksOptionsSchema>;

export const ListenbrainzWidgetsConfigSchema = z.strictObject({
  "lb-listens": LbListensOptionsSchema.optional(),
  "lb-tracks": LbTracksOptionsSchema.optional(),
});
export type ListenbrainzWidgetsConfig = z.infer<
  typeof ListenbrainzWidgetsConfigSchema
>;

/** Yaml `plugins.listenbrainz`. Identity key is `user`. */
export const ListenbrainzPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  widgets: ListenbrainzWidgetsConfigSchema.optional(),
});
export type ListenbrainzPluginConfig = z.infer<
  typeof ListenbrainzPluginConfigSchema
>;
