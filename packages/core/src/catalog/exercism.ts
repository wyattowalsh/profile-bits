import * as z from "zod";

/**
 * Exercism pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://exercism.org/api/v2/profiles/{user}
 */

export const EXERCISM_PLUGIN_ID = "exercism" as const;
export const EXERCISM_INTEGRATION_ID = "exercism" as const;
export const EXERCISM_AUTH = "none" as const;
/** Yaml / client identity field. Exercism handle. */
export const EXERCISM_IDENTITY_KEY = "user" as const;
export const EXERCISM_WIDGET_IDS = [
  "exercism-profile",
  "exercism-tracks",
] as const;
export const EXERCISM_DEFAULT_WIDGET_IDS = ["exercism-profile"] as const;
export const EXERCISM_MISSING_TOKEN_OUTCOME = "render" as const;

export const EXERCISM_WIDGET_INTEGRATIONS = {
  "exercism-profile": [EXERCISM_INTEGRATION_ID],
  "exercism-tracks": [EXERCISM_INTEGRATION_ID],
} as const;

export const EXERCISM_ORIGIN = "https://exercism.org";
export const EXERCISM_PROFILE_PATH = "/api/v2/profiles/";
export const EXERCISM_PROFILE_URL = `${EXERCISM_ORIGIN}${EXERCISM_PROFILE_PATH}`;
export const EXERCISM_USER_AGENT = "profile-bits";
export const EXERCISM_ACCEPT = "application/json";
export const EXERCISM_TIMEOUT_MS = 10_000;
export const EXERCISM_MAX_BYTES = 1_048_576;
export const EXERCISM_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const EXERCISM_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const EXERCISM_PROFILE_FILENAME_DEFAULT = "exercism-profile";
export const EXERCISM_TRACKS_FILENAME_DEFAULT = "exercism-tracks";
export const EXERCISM_ANIMATE_DEFAULT = false;

export const ExercismProfileOptionsSchema = z.strictObject({
  filename: z.string().default(EXERCISM_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(EXERCISM_ANIMATE_DEFAULT),
});
export type ExercismProfileOptions = z.infer<
  typeof ExercismProfileOptionsSchema
>;

export const ExercismTracksOptionsSchema = z.strictObject({
  filename: z.string().default(EXERCISM_TRACKS_FILENAME_DEFAULT),
  animate: z.boolean().default(EXERCISM_ANIMATE_DEFAULT),
});
export type ExercismTracksOptions = z.infer<typeof ExercismTracksOptionsSchema>;

export const ExercismWidgetsConfigSchema = z.strictObject({
  "exercism-profile": ExercismProfileOptionsSchema.optional(),
  "exercism-tracks": ExercismTracksOptionsSchema.optional(),
});
export type ExercismWidgetsConfig = z.infer<
  typeof ExercismWidgetsConfigSchema
>;

/** Yaml `plugins.exercism`. Identity key is `user`. */
export const ExercismPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: ExercismWidgetsConfigSchema.optional(),
});
export type ExercismPluginConfig = z.infer<typeof ExercismPluginConfigSchema>;
