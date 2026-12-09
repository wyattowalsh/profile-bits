import * as z from "zod";

/**
 * AtCoder pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://atcoder.jp/users/{user}/history/json
 */

export const ATCODER_PLUGIN_ID = "atcoder" as const;
export const ATCODER_INTEGRATION_ID = "atcoder" as const;
export const ATCODER_AUTH = "none" as const;
export const ATCODER_IDENTITY_KEY = "user" as const;
export const ATCODER_WIDGET_IDS = [
  "atcoder-rating",
  "atcoder-history",
] as const;
export const ATCODER_DEFAULT_WIDGET_IDS = ["atcoder-rating"] as const;
export const ATCODER_MISSING_TOKEN_OUTCOME = "render" as const;

export const ATCODER_WIDGET_INTEGRATIONS = {
  "atcoder-rating": [ATCODER_INTEGRATION_ID],
  "atcoder-history": [ATCODER_INTEGRATION_ID],
} as const;

export const ATCODER_ORIGIN = "https://atcoder.jp";
export const ATCODER_HOST = "atcoder.jp";
export const ATCODER_HISTORY_PATH = "/users";
export const ATCODER_USER_AGENT = "profile-bits";
export const ATCODER_TIMEOUT_MS = 10_000;
export const ATCODER_MAX_BYTES = 1_048_576;
export const ATCODER_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const ATCODER_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const ATCODER_RATING_FILENAME_DEFAULT = "atcoder-rating";
export const ATCODER_HISTORY_FILENAME_DEFAULT = "atcoder-history";
export const ATCODER_ANIMATE_DEFAULT = false;

export const AtcoderRatingOptionsSchema = z.strictObject({
  filename: z.string().default(ATCODER_RATING_FILENAME_DEFAULT),
  animate: z.boolean().default(ATCODER_ANIMATE_DEFAULT),
});
export type AtcoderRatingOptions = z.infer<typeof AtcoderRatingOptionsSchema>;

export const AtcoderHistoryOptionsSchema = z.strictObject({
  filename: z.string().default(ATCODER_HISTORY_FILENAME_DEFAULT),
  animate: z.boolean().default(ATCODER_ANIMATE_DEFAULT),
});
export type AtcoderHistoryOptions = z.infer<typeof AtcoderHistoryOptionsSchema>;

export const AtcoderWidgetsConfigSchema = z.strictObject({
  "atcoder-rating": AtcoderRatingOptionsSchema.optional(),
  "atcoder-history": AtcoderHistoryOptionsSchema.optional(),
});
export type AtcoderWidgetsConfig = z.infer<typeof AtcoderWidgetsConfigSchema>;

/** Yaml `plugins.atcoder`. Identity key is `user`. */
export const AtcoderPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: AtcoderWidgetsConfigSchema.optional(),
});
export type AtcoderPluginConfig = z.infer<typeof AtcoderPluginConfigSchema>;
