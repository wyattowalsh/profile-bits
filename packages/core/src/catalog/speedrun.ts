import * as z from "zod";

/**
 * Speedrun.com pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://www.speedrun.com/api/v1/users?lookup=
 * GET https://www.speedrun.com/api/v1/users/{id}/personal-bests
 */

export const SPEEDRUN_PLUGIN_ID = "speedrun" as const;
export const SPEEDRUN_INTEGRATION_ID = "speedrun" as const;
export const SPEEDRUN_AUTH = "none" as const;
/** Yaml / client identity field. Speedrun.com username, looked up by name. */
export const SPEEDRUN_IDENTITY_KEY = "user" as const;
export const SPEEDRUN_WIDGET_IDS = ["speedrun-user", "speedrun-pbs"] as const;
export const SPEEDRUN_DEFAULT_WIDGET_IDS = ["speedrun-user"] as const;
export const SPEEDRUN_MISSING_TOKEN_OUTCOME = "render" as const;

export const SPEEDRUN_WIDGET_INTEGRATIONS = {
  "speedrun-user": [SPEEDRUN_INTEGRATION_ID],
  "speedrun-pbs": [SPEEDRUN_INTEGRATION_ID],
} as const;

export const SPEEDRUN_ORIGIN = "https://www.speedrun.com";
export const SPEEDRUN_USERS_PATH = "/api/v1/users";
export const SPEEDRUN_USERS_URL = `${SPEEDRUN_ORIGIN}${SPEEDRUN_USERS_PATH}`;
export const SPEEDRUN_USER_AGENT = "profile-bits";
export const SPEEDRUN_ACCEPT = "application/json";
export const SPEEDRUN_TIMEOUT_MS = 10_000;
export const SPEEDRUN_MAX_BYTES = 1_048_576;
export const SPEEDRUN_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const SPEEDRUN_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const SPEEDRUN_USER_FILENAME_DEFAULT = "speedrun-user";
export const SPEEDRUN_PBS_FILENAME_DEFAULT = "speedrun-pbs";
export const SPEEDRUN_ANIMATE_DEFAULT = false;

export const SpeedrunUserOptionsSchema = z.strictObject({
  filename: z.string().default(SPEEDRUN_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(SPEEDRUN_ANIMATE_DEFAULT),
});
export type SpeedrunUserOptions = z.infer<typeof SpeedrunUserOptionsSchema>;

export const SpeedrunPbsOptionsSchema = z.strictObject({
  filename: z.string().default(SPEEDRUN_PBS_FILENAME_DEFAULT),
  animate: z.boolean().default(SPEEDRUN_ANIMATE_DEFAULT),
});
export type SpeedrunPbsOptions = z.infer<typeof SpeedrunPbsOptionsSchema>;

export const SpeedrunWidgetsConfigSchema = z.strictObject({
  "speedrun-user": SpeedrunUserOptionsSchema.optional(),
  "speedrun-pbs": SpeedrunPbsOptionsSchema.optional(),
});
export type SpeedrunWidgetsConfig = z.infer<typeof SpeedrunWidgetsConfigSchema>;

/** Yaml `plugins.speedrun`. Identity key is `user`. */
export const SpeedrunPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: SpeedrunWidgetsConfigSchema.optional(),
});
export type SpeedrunPluginConfig = z.infer<typeof SpeedrunPluginConfigSchema>;
