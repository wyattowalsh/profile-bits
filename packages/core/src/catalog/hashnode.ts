import * as z from "zod";

/**
 * Hashnode pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GraphQL POST https://gql.hashnode.com. Cache key is
 * JSON.stringify({ query, variables }). redirect: "error".
 */

export const HASHNODE_PLUGIN_ID = "hashnode" as const;
export const HASHNODE_INTEGRATION_ID = "hashnode" as const;
export const HASHNODE_AUTH = "none" as const;
export const HASHNODE_IDENTITY_KEY = "user" as const;
export const HASHNODE_WIDGET_IDS = [
  "hashnode-posts",
  "hashnode-followers",
] as const;
export const HASHNODE_DEFAULT_WIDGET_IDS = ["hashnode-posts"] as const;
export const HASHNODE_MISSING_TOKEN_OUTCOME = "render" as const;

export const HASHNODE_WIDGET_INTEGRATIONS = {
  "hashnode-posts": [HASHNODE_INTEGRATION_ID],
  "hashnode-followers": [HASHNODE_INTEGRATION_ID],
} as const;

export const HASHNODE_ORIGIN = "https://gql.hashnode.com";
export const HASHNODE_GRAPHQL_URL = HASHNODE_ORIGIN;
export const HASHNODE_USER_AGENT = "profile-bits";
export const HASHNODE_TIMEOUT_MS = 10_000;
export const HASHNODE_MAX_BYTES = 1_048_576;
export const HASHNODE_REDIRECT = "error" as const;
export const HASHNODE_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const HASHNODE_POSTS_FILENAME_DEFAULT = "hashnode-posts";
export const HASHNODE_FOLLOWERS_FILENAME_DEFAULT = "hashnode-followers";
export const HASHNODE_ANIMATE_DEFAULT = false;

export const HashnodePostsOptionsSchema = z.strictObject({
  filename: z.string().default(HASHNODE_POSTS_FILENAME_DEFAULT),
  animate: z.boolean().default(HASHNODE_ANIMATE_DEFAULT),
});
export type HashnodePostsOptions = z.infer<typeof HashnodePostsOptionsSchema>;

export const HashnodeFollowersOptionsSchema = z.strictObject({
  filename: z.string().default(HASHNODE_FOLLOWERS_FILENAME_DEFAULT),
  animate: z.boolean().default(HASHNODE_ANIMATE_DEFAULT),
});
export type HashnodeFollowersOptions = z.infer<
  typeof HashnodeFollowersOptionsSchema
>;

export const HashnodeWidgetsConfigSchema = z.strictObject({
  "hashnode-posts": HashnodePostsOptionsSchema.optional(),
  "hashnode-followers": HashnodeFollowersOptionsSchema.optional(),
});
export type HashnodeWidgetsConfig = z.infer<typeof HashnodeWidgetsConfigSchema>;

/** Yaml `plugins.hashnode`. Identity key is `user`. */
export const HashnodePluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  widgets: HashnodeWidgetsConfigSchema.optional(),
});
export type HashnodePluginConfig = z.infer<typeof HashnodePluginConfigSchema>;
