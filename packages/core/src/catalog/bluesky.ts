import * as z from "zod";

/**
 * Bluesky pack catalog. `types.ts` imports this module. This module does
 * not import `types.ts`. Auth is none: a missing token is not `fail_job`.
 */

export const BLUESKY_INTEGRATION_ID = "bluesky" as const;
export const BLUESKY_AUTH = "none" as const;
export const BLUESKY_WIDGET_IDS = ["bsky-profile", "bsky-posts"] as const;
export const BLUESKY_DEFAULT_WIDGET_IDS = ["bsky-profile"] as const;
export const BLUESKY_MISSING_TOKEN_OUTCOME = "render" as const;

export const BLUESKY_WIDGET_INTEGRATIONS = {
  "bsky-profile": [BLUESKY_INTEGRATION_ID],
  "bsky-posts": [BLUESKY_INTEGRATION_ID],
} as const;

export const BSKY_PROFILE_FILENAME_DEFAULT = "bsky-profile";
export const BSKY_POSTS_FILENAME_DEFAULT = "bsky-posts";
export const BSKY_ANIMATE_DEFAULT = false;

export const BskyProfileOptionsSchema = z.strictObject({
  filename: z.string().default(BSKY_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(BSKY_ANIMATE_DEFAULT),
});
export type BskyProfileOptions = z.infer<typeof BskyProfileOptionsSchema>;

export const BskyPostsOptionsSchema = z.strictObject({
  filename: z.string().default(BSKY_POSTS_FILENAME_DEFAULT),
  animate: z.boolean().default(BSKY_ANIMATE_DEFAULT),
});
export type BskyPostsOptions = z.infer<typeof BskyPostsOptionsSchema>;

/** Widget map of optional option objects. Not an id array. */
export const BlueskyWidgetsConfigSchema = z.strictObject({
  "bsky-profile": BskyProfileOptionsSchema.optional(),
  "bsky-posts": BskyPostsOptionsSchema.optional(),
});
export type BlueskyWidgetsConfig = z.infer<typeof BlueskyWidgetsConfigSchema>;

/** Yaml `plugins.bluesky`. Identity key is `user` (Bluesky handle). */
export const BlueskyPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  widgets: BlueskyWidgetsConfigSchema.optional(),
});
export type BlueskyPluginConfig = z.infer<typeof BlueskyPluginConfigSchema>;
