import * as z from "zod";

/**
 * ORCID pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://pub.orcid.org/v3.0/{id}
 * Accept application/json. The public default is XML.
 */

export const ORCID_PLUGIN_ID = "orcid" as const;
export const ORCID_INTEGRATION_ID = "orcid" as const;
export const ORCID_AUTH = "none" as const;
/** Yaml / client identity field. ORCID iD, kept as a string. */
export const ORCID_IDENTITY_KEY = "id" as const;
export const ORCID_WIDGET_IDS = ["orcid-person", "orcid-works"] as const;
export const ORCID_DEFAULT_WIDGET_IDS = ["orcid-person"] as const;
export const ORCID_MISSING_TOKEN_OUTCOME = "render" as const;

export const ORCID_WIDGET_INTEGRATIONS = {
  "orcid-person": [ORCID_INTEGRATION_ID],
  "orcid-works": [ORCID_INTEGRATION_ID],
} as const;

export const ORCID_ORIGIN = "https://pub.orcid.org";
export const ORCID_RECORD_PREFIX = "/v3.0/";
export const ORCID_ACCEPT = "application/json";
export const ORCID_TIMEOUT_MS = 10_000;
export const ORCID_MAX_BYTES = 1_048_576;
export const ORCID_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const ORCID_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const ORCID_PERSON_FILENAME_DEFAULT = "orcid-person";
export const ORCID_WORKS_FILENAME_DEFAULT = "orcid-works";
export const ORCID_ANIMATE_DEFAULT = false;

export const OrcidPersonOptionsSchema = z.strictObject({
  filename: z.string().default(ORCID_PERSON_FILENAME_DEFAULT),
  animate: z.boolean().default(ORCID_ANIMATE_DEFAULT),
});
export type OrcidPersonOptions = z.infer<typeof OrcidPersonOptionsSchema>;

export const OrcidWorksOptionsSchema = z.strictObject({
  filename: z.string().default(ORCID_WORKS_FILENAME_DEFAULT),
  animate: z.boolean().default(ORCID_ANIMATE_DEFAULT),
});
export type OrcidWorksOptions = z.infer<typeof OrcidWorksOptionsSchema>;

export const OrcidWidgetsConfigSchema = z.strictObject({
  "orcid-person": OrcidPersonOptionsSchema.optional(),
  "orcid-works": OrcidWorksOptionsSchema.optional(),
});
export type OrcidWidgetsConfig = z.infer<typeof OrcidWidgetsConfigSchema>;

/** Yaml `plugins.orcid`. Identity key is `id`. */
export const OrcidPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: OrcidWidgetsConfigSchema.optional(),
});
export type OrcidPluginConfig = z.infer<typeof OrcidPluginConfigSchema>;
