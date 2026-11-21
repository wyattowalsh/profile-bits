import * as z from "zod";

/**
 * DBLP pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://dblp.org/search/author/api?format=json
 */

export const DBLP_PLUGIN_ID = "dblp" as const;
export const DBLP_INTEGRATION_ID = "dblp" as const;
export const DBLP_AUTH = "none" as const;
/** Yaml / client identity field. Person id or pid, kept as a string. */
export const DBLP_IDENTITY_KEY = "id" as const;
export const DBLP_WIDGET_IDS = ["dblp-author", "dblp-pubs"] as const;
export const DBLP_DEFAULT_WIDGET_IDS = ["dblp-author"] as const;
export const DBLP_MISSING_TOKEN_OUTCOME = "render" as const;

export const DBLP_WIDGET_INTEGRATIONS = {
  "dblp-author": [DBLP_INTEGRATION_ID],
  "dblp-pubs": [DBLP_INTEGRATION_ID],
} as const;

export const DBLP_ORIGIN = "https://dblp.org";
export const DBLP_AUTHOR_PATH = "/search/author/api";
export const DBLP_PUBL_PATH = "/search/publ/api";
export const DBLP_AUTHOR_URL = `${DBLP_ORIGIN}${DBLP_AUTHOR_PATH}`;
export const DBLP_ACCEPT = "application/json";
export const DBLP_TIMEOUT_MS = 10_000;
export const DBLP_MAX_BYTES = 1_048_576;
export const DBLP_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const DBLP_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const DBLP_AUTHOR_FILENAME_DEFAULT = "dblp-author";
export const DBLP_PUBS_FILENAME_DEFAULT = "dblp-pubs";
export const DBLP_ANIMATE_DEFAULT = false;

export const DblpAuthorOptionsSchema = z.strictObject({
  filename: z.string().default(DBLP_AUTHOR_FILENAME_DEFAULT),
  animate: z.boolean().default(DBLP_ANIMATE_DEFAULT),
});
export type DblpAuthorOptions = z.infer<typeof DblpAuthorOptionsSchema>;

export const DblpPubsOptionsSchema = z.strictObject({
  filename: z.string().default(DBLP_PUBS_FILENAME_DEFAULT),
  animate: z.boolean().default(DBLP_ANIMATE_DEFAULT),
});
export type DblpPubsOptions = z.infer<typeof DblpPubsOptionsSchema>;

export const DblpWidgetsConfigSchema = z.strictObject({
  "dblp-author": DblpAuthorOptionsSchema.optional(),
  "dblp-pubs": DblpPubsOptionsSchema.optional(),
});
export type DblpWidgetsConfig = z.infer<typeof DblpWidgetsConfigSchema>;

/** Yaml `plugins.dblp`. Identity key is `id`. */
export const DblpPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: DblpWidgetsConfigSchema.optional(),
});
export type DblpPluginConfig = z.infer<typeof DblpPluginConfigSchema>;
