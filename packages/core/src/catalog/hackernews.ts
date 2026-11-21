import * as z from "zod";

/**
 * Hacker News pack catalog. Yaml schema lives here so `types.ts` does not
 * import it. Auth is none: a missing token is not `fail_job`.
 */

export const HACKERNEWS_INTEGRATION_ID = "hackernews" as const;
export const HACKERNEWS_AUTH = "none" as const;
export const HACKERNEWS_WIDGET_IDS = ["hn-karma", "hn-stories"] as const;
export const HACKERNEWS_DEFAULT_WIDGET_IDS = ["hn-karma"] as const;
export const HACKERNEWS_MISSING_TOKEN_OUTCOME = "render" as const;

export const HACKERNEWS_WIDGET_INTEGRATIONS = {
  "hn-karma": [HACKERNEWS_INTEGRATION_ID],
  "hn-stories": [HACKERNEWS_INTEGRATION_ID],
} as const;

export const HN_KARMA_FILENAME_DEFAULT = "hn-karma";
export const HN_STORIES_FILENAME_DEFAULT = "hn-stories";
export const HN_ANIMATE_DEFAULT = false;

export const HnKarmaOptionsSchema = z.strictObject({
  filename: z.string().default(HN_KARMA_FILENAME_DEFAULT),
  animate: z.boolean().default(HN_ANIMATE_DEFAULT),
});
export type HnKarmaOptions = z.infer<typeof HnKarmaOptionsSchema>;

export const HnStoriesOptionsSchema = z.strictObject({
  filename: z.string().default(HN_STORIES_FILENAME_DEFAULT),
  animate: z.boolean().default(HN_ANIMATE_DEFAULT),
});
export type HnStoriesOptions = z.infer<typeof HnStoriesOptionsSchema>;

export const HackernewsWidgetsConfigSchema = z.strictObject({
  "hn-karma": HnKarmaOptionsSchema.optional(),
  "hn-stories": HnStoriesOptionsSchema.optional(),
});
export type HackernewsWidgetsConfig = z.infer<
  typeof HackernewsWidgetsConfigSchema
>;

/** Yaml `plugins.hackernews`. Identity key is `user` (HN username). */
export const HackernewsPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  widgets: HackernewsWidgetsConfigSchema.optional(),
});
export type HackernewsPluginConfig = z.infer<
  typeof HackernewsPluginConfigSchema
>;
