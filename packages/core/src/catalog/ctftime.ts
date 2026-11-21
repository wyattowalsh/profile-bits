import * as z from "zod";

/**
 * CTFtime pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://ctftime.org/api/v1/users/{id}/
 */

export const CTFTIME_PLUGIN_ID = "ctftime" as const;
export const CTFTIME_INTEGRATION_ID = "ctftime" as const;
export const CTFTIME_AUTH = "none" as const;
export const CTFTIME_IDENTITY_KEY = "id" as const;
export const CTFTIME_WIDGET_IDS = ["ctftime-user", "ctftime-events"] as const;
export const CTFTIME_DEFAULT_WIDGET_IDS = ["ctftime-user"] as const;
export const CTFTIME_MISSING_TOKEN_OUTCOME = "render" as const;

export const CTFTIME_WIDGET_INTEGRATIONS = {
  "ctftime-user": [CTFTIME_INTEGRATION_ID],
  "ctftime-events": [CTFTIME_INTEGRATION_ID],
} as const;

export const CTFTIME_ORIGIN = "https://ctftime.org";
export const CTFTIME_HOST = "ctftime.org";
export const CTFTIME_USERS_PATH = "/api/v1/users";
export const CTFTIME_USER_AGENT = "profile-bits";
export const CTFTIME_TIMEOUT_MS = 10_000;
export const CTFTIME_MAX_BYTES = 1_048_576;
export const CTFTIME_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const CTFTIME_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const CTFTIME_USER_FILENAME_DEFAULT = "ctftime-user";
export const CTFTIME_EVENTS_FILENAME_DEFAULT = "ctftime-events";
export const CTFTIME_ANIMATE_DEFAULT = false;

export const CtftimeUserOptionsSchema = z.strictObject({
  filename: z.string().default(CTFTIME_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(CTFTIME_ANIMATE_DEFAULT),
});
export type CtftimeUserOptions = z.infer<typeof CtftimeUserOptionsSchema>;

export const CtftimeEventsOptionsSchema = z.strictObject({
  filename: z.string().default(CTFTIME_EVENTS_FILENAME_DEFAULT),
  animate: z.boolean().default(CTFTIME_ANIMATE_DEFAULT),
});
export type CtftimeEventsOptions = z.infer<typeof CtftimeEventsOptionsSchema>;

export const CtftimeWidgetsConfigSchema = z.strictObject({
  "ctftime-user": CtftimeUserOptionsSchema.optional(),
  "ctftime-events": CtftimeEventsOptionsSchema.optional(),
});
export type CtftimeWidgetsConfig = z.infer<typeof CtftimeWidgetsConfigSchema>;

/** Yaml `plugins.ctftime`. Identity key is `id`. */
export const CtftimePluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: CtftimeWidgetsConfigSchema.optional(),
});
export type CtftimePluginConfig = z.infer<typeof CtftimePluginConfigSchema>;
