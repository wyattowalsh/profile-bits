import * as z from "zod";

/**
 * Modrinth pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://api.modrinth.com/v2/project/{id}
 */

export const MODRINTH_PLUGIN_ID = "modrinth" as const;
export const MODRINTH_INTEGRATION_ID = "modrinth" as const;
export const MODRINTH_AUTH = "none" as const;
export const MODRINTH_IDENTITY_KEY = "package" as const;
export const MODRINTH_WIDGET_IDS = [
  "modrinth-project",
  "modrinth-versions",
] as const;
export const MODRINTH_DEFAULT_WIDGET_IDS = ["modrinth-project"] as const;
export const MODRINTH_MISSING_TOKEN_OUTCOME = "render" as const;

export const MODRINTH_WIDGET_INTEGRATIONS = {
  "modrinth-project": [MODRINTH_INTEGRATION_ID],
  "modrinth-versions": [MODRINTH_INTEGRATION_ID],
} as const;

export const MODRINTH_ORIGIN = "https://api.modrinth.com";
export const MODRINTH_PROJECT_PREFIX = "/v2/project/";
export const MODRINTH_USER_AGENT = "profile-bits";
export const MODRINTH_TIMEOUT_MS = 10_000;
export const MODRINTH_MAX_BYTES = 1_048_576;
export const MODRINTH_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const MODRINTH_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const MODRINTH_PROJECT_FILENAME_DEFAULT = "modrinth-project";
export const MODRINTH_VERSIONS_FILENAME_DEFAULT = "modrinth-versions";
export const MODRINTH_ANIMATE_DEFAULT = false;

export const ModrinthProjectOptionsSchema = z.strictObject({
  filename: z.string().default(MODRINTH_PROJECT_FILENAME_DEFAULT),
  animate: z.boolean().default(MODRINTH_ANIMATE_DEFAULT),
});
export type ModrinthProjectOptions = z.infer<typeof ModrinthProjectOptionsSchema>;

export const ModrinthVersionsOptionsSchema = z.strictObject({
  filename: z.string().default(MODRINTH_VERSIONS_FILENAME_DEFAULT),
  animate: z.boolean().default(MODRINTH_ANIMATE_DEFAULT),
});
export type ModrinthVersionsOptions = z.infer<
  typeof ModrinthVersionsOptionsSchema
>;

export const ModrinthWidgetsConfigSchema = z.strictObject({
  "modrinth-project": ModrinthProjectOptionsSchema.optional(),
  "modrinth-versions": ModrinthVersionsOptionsSchema.optional(),
});
export type ModrinthWidgetsConfig = z.infer<
  typeof ModrinthWidgetsConfigSchema
>;

/** Yaml `plugins.modrinth`. Identity key is `package`. */
export const ModrinthPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: ModrinthWidgetsConfigSchema.optional(),
});
export type ModrinthPluginConfig = z.infer<
  typeof ModrinthPluginConfigSchema
>;
