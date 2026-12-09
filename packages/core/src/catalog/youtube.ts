import * as z from "zod";

/**
 * YouTube pack catalog. This module does not import `types.ts`.
 * Auth is required query-key. A missing token is `fail_job` before any
 * request. GET https://www.googleapis.com/youtube/v3/channels
 * GET https://www.googleapis.com/youtube/v3/search
 */

export const YOUTUBE_PLUGIN_ID = "youtube" as const;
export const YOUTUBE_INTEGRATION_ID = "youtube" as const;
export const YOUTUBE_AUTH = "required" as const;
export const YOUTUBE_IDENTITY_KEY = "channel" as const;
export const YOUTUBE_WIDGET_IDS = [
  "youtube-channel",
  "youtube-uploads",
] as const;
export const YOUTUBE_DEFAULT_WIDGET_IDS = ["youtube-channel"] as const;
export const YOUTUBE_MISSING_TOKEN_OUTCOME = "fail_job" as const;

export const YOUTUBE_WIDGET_INTEGRATIONS = {
  "youtube-channel": [YOUTUBE_INTEGRATION_ID],
  "youtube-uploads": [YOUTUBE_INTEGRATION_ID],
} as const;

export const YOUTUBE_ORIGIN = "https://www.googleapis.com";
export const YOUTUBE_HOST = "www.googleapis.com";
export const YOUTUBE_CHANNELS_PATH = "/youtube/v3/channels";
export const YOUTUBE_SEARCH_PATH = "/youtube/v3/search";
export const YOUTUBE_USER_AGENT = "profile-bits";
export const YOUTUBE_TIMEOUT_MS = 10_000;
export const YOUTUBE_MAX_BYTES = 1_048_576;
export const YOUTUBE_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const YOUTUBE_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const YOUTUBE_CHANNEL_FILENAME_DEFAULT = "youtube-channel";
export const YOUTUBE_UPLOADS_FILENAME_DEFAULT = "youtube-uploads";
export const YOUTUBE_ANIMATE_DEFAULT = false;

export const YoutubeChannelOptionsSchema = z.strictObject({
  filename: z.string().default(YOUTUBE_CHANNEL_FILENAME_DEFAULT),
  animate: z.boolean().default(YOUTUBE_ANIMATE_DEFAULT),
});
export type YoutubeChannelOptions = z.infer<typeof YoutubeChannelOptionsSchema>;

export const YoutubeUploadsOptionsSchema = z.strictObject({
  filename: z.string().default(YOUTUBE_UPLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(YOUTUBE_ANIMATE_DEFAULT),
});
export type YoutubeUploadsOptions = z.infer<typeof YoutubeUploadsOptionsSchema>;

export const YoutubeWidgetsConfigSchema = z.strictObject({
  "youtube-channel": YoutubeChannelOptionsSchema.optional(),
  "youtube-uploads": YoutubeUploadsOptionsSchema.optional(),
});
export type YoutubeWidgetsConfig = z.infer<typeof YoutubeWidgetsConfigSchema>;

/** Yaml `plugins.youtube`. Identity key is `channel`. */
export const YoutubePluginConfigSchema = z.strictObject({
  channel: z.string().min(1),
  token_env: z.string().trim().min(1).optional(),
  widgets: YoutubeWidgetsConfigSchema.optional(),
});
export type YoutubePluginConfig = z.infer<typeof YoutubePluginConfigSchema>;
