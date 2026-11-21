import * as z from "zod";

/**
 * Kitsu pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://kitsu.io/api/edge/users?filter[name]=
 * GET https://kitsu.io/api/edge/users/{id}/library-entries
 */

export const KITSU_PLUGIN_ID = "kitsu" as const;
export const KITSU_INTEGRATION_ID = "kitsu" as const;
export const KITSU_AUTH = "none" as const;
/** Yaml / client identity field. Kitsu username. */
export const KITSU_IDENTITY_KEY = "user" as const;
export const KITSU_WIDGET_IDS = ["kitsu-user", "kitsu-library"] as const;
export const KITSU_DEFAULT_WIDGET_IDS = ["kitsu-user"] as const;
export const KITSU_MISSING_TOKEN_OUTCOME = "render" as const;

export const KITSU_WIDGET_INTEGRATIONS = {
  "kitsu-user": [KITSU_INTEGRATION_ID],
  "kitsu-library": [KITSU_INTEGRATION_ID],
} as const;

export const KITSU_ORIGIN = "https://kitsu.io";
export const KITSU_USERS_PATH = "/api/edge/users";
export const KITSU_USERS_URL = `${KITSU_ORIGIN}${KITSU_USERS_PATH}`;
export const KITSU_USER_AGENT = "profile-bits";
export const KITSU_ACCEPT = "application/vnd.api+json";
export const KITSU_TIMEOUT_MS = 10_000;
export const KITSU_MAX_BYTES = 1_048_576;
export const KITSU_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const KITSU_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const KITSU_USER_FILENAME_DEFAULT = "kitsu-user";
export const KITSU_LIBRARY_FILENAME_DEFAULT = "kitsu-library";
export const KITSU_ANIMATE_DEFAULT = false;

export const KitsuUserOptionsSchema = z.strictObject({
  filename: z.string().default(KITSU_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(KITSU_ANIMATE_DEFAULT),
});
export type KitsuUserOptions = z.infer<typeof KitsuUserOptionsSchema>;

export const KitsuLibraryOptionsSchema = z.strictObject({
  filename: z.string().default(KITSU_LIBRARY_FILENAME_DEFAULT),
  animate: z.boolean().default(KITSU_ANIMATE_DEFAULT),
});
export type KitsuLibraryOptions = z.infer<typeof KitsuLibraryOptionsSchema>;

export const KitsuWidgetsConfigSchema = z.strictObject({
  "kitsu-user": KitsuUserOptionsSchema.optional(),
  "kitsu-library": KitsuLibraryOptionsSchema.optional(),
});
export type KitsuWidgetsConfig = z.infer<typeof KitsuWidgetsConfigSchema>;

/** Yaml `plugins.kitsu`. Identity key is `user`. */
export const KitsuPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: KitsuWidgetsConfigSchema.optional(),
});
export type KitsuPluginConfig = z.infer<typeof KitsuPluginConfigSchema>;
