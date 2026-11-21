/**
 * Reddit pack catalog. Leaf schema for a later types.ts merge.
 * Identity key is `user`. Auth is none. Default widget is reddit-karma.
 */
import * as z from "zod";

export const REDDIT_PLUGIN_ID = "reddit" as const;
export const REDDIT_INTEGRATION_ID = "reddit" as const;
export const REDDIT_AUTH = "none" as const;
export const REDDIT_IDENTITY_KEY = "user" as const;
export const REDDIT_WIDGET_IDS = ["reddit-karma", "reddit-posts"] as const;
export type RedditWidgetId = (typeof REDDIT_WIDGET_IDS)[number];

/** Pack default when reddit is on with no widget list. */
export const REDDIT_PACK_DEFAULT_WIDGETS = ["reddit-karma"] as const;

export const REDDIT_KARMA_FILENAME_DEFAULT = "reddit-karma";
export const REDDIT_POSTS_FILENAME_DEFAULT = "reddit-posts";
export const REDDIT_ANIMATE_DEFAULT = false;

export const REDDIT_CARD_SIZE = { width: 480, height: 160 } as const;

export const REDDIT_ORIGIN = "https://www.reddit.com";
export const REDDIT_USER_AGENT = "profile-bits";
export const REDDIT_TIMEOUT_MS = 10_000;
export const REDDIT_MAX_BYTES = 1_048_576;
export const REDDIT_REDIRECT = "error" as const;

/** 403 and 429 are fail_widget here, not classifyHttp backoff. */
export const REDDIT_FAIL_WIDGET_STATUSES = [404, 401, 403, 429] as const;

export function redditAboutUrl(name: string): string {
  return `${REDDIT_ORIGIN}/user/${encodeURIComponent(name)}/about.json`;
}

export function redditSubmittedUrl(name: string): string {
  return `${REDDIT_ORIGIN}/user/${encodeURIComponent(name)}/submitted.json`;
}

export const REDDIT_WIDGET_INTEGRATIONS = {
  "reddit-karma": ["reddit"],
  "reddit-posts": ["reddit"],
} as const satisfies Record<RedditWidgetId, readonly ["reddit"]>;

export const RedditKarmaOptionsSchema = z.strictObject({
  filename: z.string().default(REDDIT_KARMA_FILENAME_DEFAULT),
  animate: z.boolean().default(REDDIT_ANIMATE_DEFAULT),
});
export type RedditKarmaOptions = z.infer<typeof RedditKarmaOptionsSchema>;

export const RedditPostsOptionsSchema = z.strictObject({
  filename: z.string().default(REDDIT_POSTS_FILENAME_DEFAULT),
  animate: z.boolean().default(REDDIT_ANIMATE_DEFAULT),
});
export type RedditPostsOptions = z.infer<typeof RedditPostsOptionsSchema>;

export const RedditWidgetsConfigSchema = z.strictObject({
  "reddit-karma": RedditKarmaOptionsSchema.optional(),
  "reddit-posts": RedditPostsOptionsSchema.optional(),
});
export type RedditWidgetsConfig = z.infer<typeof RedditWidgetsConfigSchema>;

export const RedditPluginConfigSchema = z.strictObject({
  user: z.string().min(1).optional(),
  widgets: RedditWidgetsConfigSchema.optional(),
});
export type RedditPluginConfig = z.infer<typeof RedditPluginConfigSchema>;

export const redditIntegrationIdentity = {
  id: REDDIT_INTEGRATION_ID,
  auth: REDDIT_AUTH,
  scopes: [] as const,
};

export const redditKarmaIdentity = {
  id: "reddit-karma",
  title: "Reddit karma",
  description: "Link, comment, and total karma for a Reddit user.",
  integrations: ["reddit"],
  size: REDDIT_CARD_SIZE,
  formats: ["svg"],
  source: "react",
} as const;

export const redditPostsIdentity = {
  id: "reddit-posts",
  title: "Reddit posts",
  description: "Recent posts submitted by a Reddit user.",
  integrations: ["reddit"],
  size: REDDIT_CARD_SIZE,
  formats: ["svg"],
  source: "react",
} as const;
