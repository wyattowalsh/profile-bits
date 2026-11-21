import * as z from "zod";

/**
 * Bitbucket pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `user`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://api.bitbucket.org/2.0/users/{user}
 * GET https://api.bitbucket.org/2.0/repositories/{user}
 */

export const BITBUCKET_PLUGIN_ID = "bitbucket" as const;
export const BITBUCKET_INTEGRATION_ID = "bitbucket" as const;
export const BITBUCKET_AUTH = "none" as const;
export const BITBUCKET_IDENTITY_KEY = "user" as const;
export const BITBUCKET_WIDGET_IDS = [
  "bitbucket-user",
  "bitbucket-repos",
] as const;
export const BITBUCKET_DEFAULT_WIDGET_IDS = ["bitbucket-user"] as const;
export const BITBUCKET_MISSING_TOKEN_OUTCOME = "render" as const;

export const BITBUCKET_WIDGET_INTEGRATIONS = {
  "bitbucket-user": [BITBUCKET_INTEGRATION_ID],
  "bitbucket-repos": [BITBUCKET_INTEGRATION_ID],
} as const;

export const BITBUCKET_ORIGIN = "https://api.bitbucket.org";
export const BITBUCKET_USERS_PREFIX = "/2.0/users/";
export const BITBUCKET_REPOS_PREFIX = "/2.0/repositories/";
export const BITBUCKET_USER_AGENT = "profile-bits";
export const BITBUCKET_TIMEOUT_MS = 10_000;
export const BITBUCKET_MAX_BYTES = 1_048_576;
export const BITBUCKET_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const BITBUCKET_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const BITBUCKET_USER_FILENAME_DEFAULT = "bitbucket-user";
export const BITBUCKET_REPOS_FILENAME_DEFAULT = "bitbucket-repos";
export const BITBUCKET_ANIMATE_DEFAULT = false;

export const BitbucketUserOptionsSchema = z.strictObject({
  filename: z.string().default(BITBUCKET_USER_FILENAME_DEFAULT),
  animate: z.boolean().default(BITBUCKET_ANIMATE_DEFAULT),
});
export type BitbucketUserOptions = z.infer<typeof BitbucketUserOptionsSchema>;

export const BitbucketReposOptionsSchema = z.strictObject({
  filename: z.string().default(BITBUCKET_REPOS_FILENAME_DEFAULT),
  animate: z.boolean().default(BITBUCKET_ANIMATE_DEFAULT),
});
export type BitbucketReposOptions = z.infer<
  typeof BitbucketReposOptionsSchema
>;

export const BitbucketWidgetsConfigSchema = z.strictObject({
  "bitbucket-user": BitbucketUserOptionsSchema.optional(),
  "bitbucket-repos": BitbucketReposOptionsSchema.optional(),
});
export type BitbucketWidgetsConfig = z.infer<
  typeof BitbucketWidgetsConfigSchema
>;

/** Yaml `plugins.bitbucket`. Identity key is `user`. */
export const BitbucketPluginConfigSchema = z.strictObject({
  user: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "user is required",
    }),
  widgets: BitbucketWidgetsConfigSchema.optional(),
});
export type BitbucketPluginConfig = z.infer<
  typeof BitbucketPluginConfigSchema
>;
