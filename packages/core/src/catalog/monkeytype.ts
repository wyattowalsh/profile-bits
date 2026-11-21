import * as z from "zod";

/**
 * Monkeytype pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.monkeytype.com/users/{name}/profile
 */

export const MONKEYTYPE_PLUGIN_ID = "monkeytype" as const;
export const MONKEYTYPE_INTEGRATION_ID = "monkeytype" as const;
export const MONKEYTYPE_AUTH = "none" as const;
/** Yaml / client identity field. Monkeytype username. */
export const MONKEYTYPE_IDENTITY_KEY = "user" as const;
export const MONKEYTYPE_WIDGET_IDS = [
  "monkeytype-profile",
  "monkeytype-pbs",
] as const;
export const MONKEYTYPE_DEFAULT_WIDGET_IDS = ["monkeytype-profile"] as const;
export const MONKEYTYPE_MISSING_TOKEN_OUTCOME = "render" as const;

export const MONKEYTYPE_WIDGET_INTEGRATIONS = {
  "monkeytype-profile": [MONKEYTYPE_INTEGRATION_ID],
  "monkeytype-pbs": [MONKEYTYPE_INTEGRATION_ID],
} as const;

export const MONKEYTYPE_ORIGIN = "https://api.monkeytype.com";
export const MONKEYTYPE_PROFILE_PATH = "/users/";
export const MONKEYTYPE_PROFILE_URL = `${MONKEYTYPE_ORIGIN}${MONKEYTYPE_PROFILE_PATH}`;
export const MONKEYTYPE_USER_AGENT = "profile-bits";
export const MONKEYTYPE_ACCEPT = "application/json";
export const MONKEYTYPE_TIMEOUT_MS = 10_000;
export const MONKEYTYPE_MAX_BYTES = 1_048_576;
export const MONKEYTYPE_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const MONKEYTYPE_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const MONKEYTYPE_PROFILE_FILENAME_DEFAULT = "monkeytype-profile";
export const MONKEYTYPE_PBS_FILENAME_DEFAULT = "monkeytype-pbs";
export const MONKEYTYPE_ANIMATE_DEFAULT = false;

export const MonkeytypeProfileOptionsSchema = z.strictObject({
  filename: z.string().default(MONKEYTYPE_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(MONKEYTYPE_ANIMATE_DEFAULT),
});
export type MonkeytypeProfileOptions = z.infer<
  typeof MonkeytypeProfileOptionsSchema
>;

export const MonkeytypePbsOptionsSchema = z.strictObject({
  filename: z.string().default(MONKEYTYPE_PBS_FILENAME_DEFAULT),
  animate: z.boolean().default(MONKEYTYPE_ANIMATE_DEFAULT),
});
export type MonkeytypePbsOptions = z.infer<typeof MonkeytypePbsOptionsSchema>;

export const MonkeytypeWidgetsConfigSchema = z.strictObject({
  "monkeytype-profile": MonkeytypeProfileOptionsSchema.optional(),
  "monkeytype-pbs": MonkeytypePbsOptionsSchema.optional(),
});
export type MonkeytypeWidgetsConfig = z.infer<
  typeof MonkeytypeWidgetsConfigSchema
>;

/** Yaml `plugins.monkeytype`. Identity key is `user`. */
export const MonkeytypePluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: MonkeytypeWidgetsConfigSchema.optional(),
});
export type MonkeytypePluginConfig = z.infer<
  typeof MonkeytypePluginConfigSchema
>;
