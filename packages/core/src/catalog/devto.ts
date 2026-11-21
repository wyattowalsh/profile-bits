import * as z from "zod";

/**
 * Dev.to pack catalog. `types.ts` imports this module. This module does
 * not import `types.ts`. Auth is none: a missing token is not a job failure.
 * Identity key is `user`.
 * GET https://dev.to/api/users/by_username?url={user}
 * GET https://dev.to/api/articles?username={user}&per_page=5
 */

export const DEVTO_INTEGRATION_ID = "devto" as const;
export const DEVTO_AUTH = "none" as const;
export const DEVTO_WIDGET_IDS = ["devto-articles", "devto-reactions"] as const;
export const DEVTO_DEFAULT_WIDGET_IDS = ["devto-articles"] as const;
export const DEVTO_MISSING_TOKEN_OUTCOME = "render" as const;

export const DEVTO_WIDGET_INTEGRATIONS = {
  "devto-articles": [DEVTO_INTEGRATION_ID],
  "devto-reactions": [DEVTO_INTEGRATION_ID],
} as const;

export const DEVTO_ARTICLES_FILENAME_DEFAULT = "devto-articles";
export const DEVTO_REACTIONS_FILENAME_DEFAULT = "devto-reactions";
export const DEVTO_ANIMATE_DEFAULT = false;

export const DevtoArticlesOptionsSchema = z.strictObject({
  filename: z.string().default(DEVTO_ARTICLES_FILENAME_DEFAULT),
  animate: z.boolean().default(DEVTO_ANIMATE_DEFAULT),
});
export type DevtoArticlesOptions = z.infer<typeof DevtoArticlesOptionsSchema>;

export const DevtoReactionsOptionsSchema = z.strictObject({
  filename: z.string().default(DEVTO_REACTIONS_FILENAME_DEFAULT),
  animate: z.boolean().default(DEVTO_ANIMATE_DEFAULT),
});
export type DevtoReactionsOptions = z.infer<typeof DevtoReactionsOptionsSchema>;

export const DevtoWidgetsConfigSchema = z.strictObject({
  "devto-articles": DevtoArticlesOptionsSchema.optional(),
  "devto-reactions": DevtoReactionsOptionsSchema.optional(),
});
export type DevtoWidgetsConfig = z.infer<typeof DevtoWidgetsConfigSchema>;

/** Yaml `plugins.devto`. Identity key is `user` (DEV username). */
export const DevtoPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: DevtoWidgetsConfigSchema.optional(),
});
export type DevtoPluginConfig = z.infer<typeof DevtoPluginConfigSchema>;
