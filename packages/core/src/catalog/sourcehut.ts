import * as z from "zod";

/**
 * SourceHut pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GraphQL POST https://meta.sr.ht/query
 */

export const SOURCEHUT_PLUGIN_ID = "sourcehut" as const;
export const SOURCEHUT_INTEGRATION_ID = "sourcehut" as const;
export const SOURCEHUT_AUTH = "none" as const;
/** Yaml / client identity field. */
export const SOURCEHUT_IDENTITY_KEY = "user" as const;
export const SOURCEHUT_WIDGET_IDS = [
  "sourcehut-user",
  "sourcehut-repos",
] as const;
export const SOURCEHUT_DEFAULT_WIDGET_IDS = ["sourcehut-user"] as const;
export const SOURCEHUT_MISSING_TOKEN_OUTCOME = "render" as const;

export const SOURCEHUT_WIDGET_INTEGRATIONS = {
  "sourcehut-user": [SOURCEHUT_INTEGRATION_ID],
  "sourcehut-repos": [SOURCEHUT_INTEGRATION_ID],
} as const;

export const SOURCEHUT_ORIGIN = "https://meta.sr.ht";
export const SOURCEHUT_QUERY_PATH = "/query";
export const SOURCEHUT_QUERY_URL = `${SOURCEHUT_ORIGIN}${SOURCEHUT_QUERY_PATH}`;
export const SOURCEHUT_ACCEPT = "application/json";
export const SOURCEHUT_USER_AGENT = "profile-bits";
export const SOURCEHUT_TIMEOUT_MS = 10_000;
export const SOURCEHUT_MAX_BYTES = 1_048_576;
export const SOURCEHUT_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const SOURCEHUT_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const SOURCEHUT_USER_FILENAME_DEFAULT = "sourcehut-user";
export const SOURCEHUT_REPOS_FILENAME_DEFAULT = "sourcehut-repos";
export const SOURCEHUT_ANIMATE_DEFAULT = false;

export const SourcehutUserOptionsSchema = z.strictObject({
  filename: z.string().default(SOURCEHUT_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(SOURCEHUT_ANIMATE_DEFAULT),
});
export type SourcehutUserOptions = z.infer<typeof SourcehutUserOptionsSchema>;

export const SourcehutReposOptionsSchema = z.strictObject({
  filename: z.string().default(SOURCEHUT_REPOS_FILENAME_DEFAULT),
  animate: z.boolean().default(SOURCEHUT_ANIMATE_DEFAULT),
});
export type SourcehutReposOptions = z.infer<typeof SourcehutReposOptionsSchema>;

export const SourcehutWidgetsConfigSchema = z.strictObject({
  "sourcehut-user": SourcehutUserOptionsSchema.optional(),
  "sourcehut-repos": SourcehutReposOptionsSchema.optional(),
});
export type SourcehutWidgetsConfig = z.infer<
  typeof SourcehutWidgetsConfigSchema
>;

/** Yaml `plugins.sourcehut`. Identity key is `user`. */
export const SourcehutPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: SourcehutWidgetsConfigSchema.optional(),
});
export type SourcehutPluginConfig = z.infer<typeof SourcehutPluginConfigSchema>;
