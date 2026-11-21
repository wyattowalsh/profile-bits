import * as z from "zod";

/**
 * Launchpad pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.launchpad.net/1.0/~{user}
 */

export const LAUNCHPAD_PLUGIN_ID = "launchpad" as const;
export const LAUNCHPAD_INTEGRATION_ID = "launchpad" as const;
export const LAUNCHPAD_AUTH = "none" as const;
/** Yaml / client identity field. The path uses `~{user}`. */
export const LAUNCHPAD_IDENTITY_KEY = "user" as const;
export const LAUNCHPAD_WIDGET_IDS = [
  "launchpad-user",
  "launchpad-ppas",
] as const;
export const LAUNCHPAD_DEFAULT_WIDGET_IDS = ["launchpad-user"] as const;
export const LAUNCHPAD_MISSING_TOKEN_OUTCOME = "render" as const;

export const LAUNCHPAD_WIDGET_INTEGRATIONS = {
  "launchpad-user": [LAUNCHPAD_INTEGRATION_ID],
  "launchpad-ppas": [LAUNCHPAD_INTEGRATION_ID],
} as const;

export const LAUNCHPAD_ORIGIN = "https://api.launchpad.net";
export const LAUNCHPAD_ACCEPT = "application/json";
export const LAUNCHPAD_TIMEOUT_MS = 10_000;
export const LAUNCHPAD_MAX_BYTES = 1_048_576;
export const LAUNCHPAD_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const LAUNCHPAD_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const LAUNCHPAD_USER_FILENAME_DEFAULT = "launchpad-user";
export const LAUNCHPAD_PPAS_FILENAME_DEFAULT = "launchpad-ppas";
export const LAUNCHPAD_ANIMATE_DEFAULT = false;

export const LaunchpadUserOptionsSchema = z.strictObject({
  filename: z.string().default(LAUNCHPAD_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(LAUNCHPAD_ANIMATE_DEFAULT),
});
export type LaunchpadUserOptions = z.infer<typeof LaunchpadUserOptionsSchema>;

export const LaunchpadPpasOptionsSchema = z.strictObject({
  filename: z.string().default(LAUNCHPAD_PPAS_FILENAME_DEFAULT),
  animate: z.boolean().default(LAUNCHPAD_ANIMATE_DEFAULT),
});
export type LaunchpadPpasOptions = z.infer<typeof LaunchpadPpasOptionsSchema>;

export const LaunchpadWidgetsConfigSchema = z.strictObject({
  "launchpad-user": LaunchpadUserOptionsSchema.optional(),
  "launchpad-ppas": LaunchpadPpasOptionsSchema.optional(),
});
export type LaunchpadWidgetsConfig = z.infer<
  typeof LaunchpadWidgetsConfigSchema
>;

/** Yaml `plugins.launchpad`. Identity key is `user`. */
export const LaunchpadPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: LaunchpadWidgetsConfigSchema.optional(),
});
export type LaunchpadPluginConfig = z.infer<typeof LaunchpadPluginConfigSchema>;
