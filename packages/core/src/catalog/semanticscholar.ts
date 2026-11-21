import * as z from "zod";

/**
 * Semantic Scholar pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.semanticscholar.org/graph/v1/author/{id}
 */

export const SEMANTICSCHOLAR_PLUGIN_ID = "semanticscholar" as const;
export const SEMANTICSCHOLAR_INTEGRATION_ID = "semanticscholar" as const;
export const SEMANTICSCHOLAR_AUTH = "none" as const;
/** Yaml / client identity field. Author id, kept as a string. */
export const SEMANTICSCHOLAR_IDENTITY_KEY = "id" as const;
export const SEMANTICSCHOLAR_WIDGET_IDS = ["s2-author", "s2-papers"] as const;
export const SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS = ["s2-author"] as const;
export const SEMANTICSCHOLAR_MISSING_TOKEN_OUTCOME = "render" as const;

export const SEMANTICSCHOLAR_WIDGET_INTEGRATIONS = {
  "s2-author": [SEMANTICSCHOLAR_INTEGRATION_ID],
  "s2-papers": [SEMANTICSCHOLAR_INTEGRATION_ID],
} as const;

export const SEMANTICSCHOLAR_ORIGIN = "https://api.semanticscholar.org";
export const SEMANTICSCHOLAR_AUTHOR_PREFIX = "/graph/v1/author/";
export const SEMANTICSCHOLAR_FIELDS =
  "name,affiliations,paperCount,citationCount,hIndex,papers.title,papers.year,papers.citationCount";
export const SEMANTICSCHOLAR_ACCEPT = "application/json";
export const SEMANTICSCHOLAR_TIMEOUT_MS = 10_000;
export const SEMANTICSCHOLAR_MAX_BYTES = 1_048_576;
export const SEMANTICSCHOLAR_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const SEMANTICSCHOLAR_FAIL_WIDGET_STATUSES = [
  401, 403, 404, 429,
] as const;

export const SEMANTICSCHOLAR_AUTHOR_FILENAME_DEFAULT = "s2-author";
export const SEMANTICSCHOLAR_PAPERS_FILENAME_DEFAULT = "s2-papers";
export const SEMANTICSCHOLAR_ANIMATE_DEFAULT = false;

export const S2AuthorOptionsSchema = z.strictObject({
  filename: z.string().default(SEMANTICSCHOLAR_AUTHOR_FILENAME_DEFAULT),
  animate: z.boolean().default(SEMANTICSCHOLAR_ANIMATE_DEFAULT),
});
export type S2AuthorOptions = z.infer<typeof S2AuthorOptionsSchema>;

export const S2PapersOptionsSchema = z.strictObject({
  filename: z.string().default(SEMANTICSCHOLAR_PAPERS_FILENAME_DEFAULT),
  animate: z.boolean().default(SEMANTICSCHOLAR_ANIMATE_DEFAULT),
});
export type S2PapersOptions = z.infer<typeof S2PapersOptionsSchema>;

export const SemanticscholarWidgetsConfigSchema = z.strictObject({
  "s2-author": S2AuthorOptionsSchema.optional(),
  "s2-papers": S2PapersOptionsSchema.optional(),
});
export type SemanticscholarWidgetsConfig = z.infer<
  typeof SemanticscholarWidgetsConfigSchema
>;

/** Yaml `plugins.semanticscholar`. Identity key is `id`. */
export const SemanticscholarPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: SemanticscholarWidgetsConfigSchema.optional(),
});
export type SemanticscholarPluginConfig = z.infer<
  typeof SemanticscholarPluginConfigSchema
>;
