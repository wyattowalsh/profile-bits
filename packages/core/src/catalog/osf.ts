import * as z from "zod";

/**
 * OSF pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.osf.io/v2/users/{id}
 */

export const OSF_PLUGIN_ID = "osf" as const;
export const OSF_INTEGRATION_ID = "osf" as const;
export const OSF_AUTH = "none" as const;
/** Yaml / client identity field. User id, kept as a string. */
export const OSF_IDENTITY_KEY = "id" as const;
export const OSF_WIDGET_IDS = ["osf-user", "osf-nodes"] as const;
export const OSF_DEFAULT_WIDGET_IDS = ["osf-user"] as const;
export const OSF_MISSING_TOKEN_OUTCOME = "render" as const;

export const OSF_WIDGET_INTEGRATIONS = {
  "osf-user": [OSF_INTEGRATION_ID],
  "osf-nodes": [OSF_INTEGRATION_ID],
} as const;

export const OSF_ORIGIN = "https://api.osf.io";
export const OSF_USERS_PREFIX = "/v2/users/";
export const OSF_ACCEPT = "application/json";
export const OSF_TIMEOUT_MS = 10_000;
export const OSF_MAX_BYTES = 1_048_576;
export const OSF_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const OSF_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const OSF_USER_FILENAME_DEFAULT = "osf-user";
export const OSF_NODES_FILENAME_DEFAULT = "osf-nodes";
export const OSF_ANIMATE_DEFAULT = false;

export const OsfUserOptionsSchema = z.strictObject({
  filename: z.string().default(OSF_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(OSF_ANIMATE_DEFAULT),
});
export type OsfUserOptions = z.infer<typeof OsfUserOptionsSchema>;

export const OsfNodesOptionsSchema = z.strictObject({
  filename: z.string().default(OSF_NODES_FILENAME_DEFAULT),
  animate: z.boolean().default(OSF_ANIMATE_DEFAULT),
});
export type OsfNodesOptions = z.infer<typeof OsfNodesOptionsSchema>;

export const OsfWidgetsConfigSchema = z.strictObject({
  "osf-user": OsfUserOptionsSchema.optional(),
  "osf-nodes": OsfNodesOptionsSchema.optional(),
});
export type OsfWidgetsConfig = z.infer<typeof OsfWidgetsConfigSchema>;

/** Yaml `plugins.osf`. Identity key is `id`. */
export const OsfPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: OsfWidgetsConfigSchema.optional(),
});
export type OsfPluginConfig = z.infer<typeof OsfPluginConfigSchema>;
