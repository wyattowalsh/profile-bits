import * as z from "zod";

/**
 * OpenAlex pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.openalex.org/authors/{id}
 */

export const OPENALEX_PLUGIN_ID = "openalex" as const;
export const OPENALEX_INTEGRATION_ID = "openalex" as const;
export const OPENALEX_AUTH = "none" as const;
export const OPENALEX_IDENTITY_KEY = "id" as const;
export const OPENALEX_WIDGET_IDS = [
  "openalex-works",
  "openalex-citations",
] as const;
export const OPENALEX_DEFAULT_WIDGET_IDS = ["openalex-works"] as const;
export const OPENALEX_MISSING_TOKEN_OUTCOME = "render" as const;

export const OPENALEX_WIDGET_INTEGRATIONS = {
  "openalex-works": [OPENALEX_INTEGRATION_ID],
  "openalex-citations": [OPENALEX_INTEGRATION_ID],
} as const;

export const OPENALEX_ORIGIN = "https://api.openalex.org";
export const OPENALEX_HOST = "api.openalex.org";
export const OPENALEX_AUTHORS_PATH = "/authors";
export const OPENALEX_USER_AGENT = "profile-bits";
export const OPENALEX_TIMEOUT_MS = 10_000;
export const OPENALEX_MAX_BYTES = 1_048_576;
export const OPENALEX_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const OPENALEX_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const OPENALEX_WORKS_FILENAME_DEFAULT = "openalex-works";
export const OPENALEX_CITATIONS_FILENAME_DEFAULT = "openalex-citations";
export const OPENALEX_ANIMATE_DEFAULT = false;

export const OpenalexWorksOptionsSchema = z.strictObject({
  filename: z.string().default(OPENALEX_WORKS_FILENAME_DEFAULT),
  animate: z.boolean().default(OPENALEX_ANIMATE_DEFAULT),
});
export type OpenalexWorksOptions = z.infer<typeof OpenalexWorksOptionsSchema>;

export const OpenalexCitationsOptionsSchema = z.strictObject({
  filename: z.string().default(OPENALEX_CITATIONS_FILENAME_DEFAULT),
  animate: z.boolean().default(OPENALEX_ANIMATE_DEFAULT),
});
export type OpenalexCitationsOptions = z.infer<
  typeof OpenalexCitationsOptionsSchema
>;

export const OpenalexWidgetsConfigSchema = z.strictObject({
  "openalex-works": OpenalexWorksOptionsSchema.optional(),
  "openalex-citations": OpenalexCitationsOptionsSchema.optional(),
});
export type OpenalexWidgetsConfig = z.infer<typeof OpenalexWidgetsConfigSchema>;

/** Yaml `plugins.openalex`. Identity key is `id` (OpenAlex author id). */
export const OpenalexPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: OpenalexWidgetsConfigSchema.optional(),
});
export type OpenalexPluginConfig = z.infer<typeof OpenalexPluginConfigSchema>;
