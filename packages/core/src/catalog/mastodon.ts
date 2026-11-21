import * as z from "zod";

/**
 * Mastodon pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * Instance host is required. GET https://{host}/api/v1/accounts/lookup
 * and https://{host}/api/v1/accounts/{id}/statuses.
 * User-supplied hosts use the http SSRF gate (https, public unicast,
 * redirect manual, hop cap).
 */

export const MASTODON_PLUGIN_ID = "mastodon" as const;
export const MASTODON_INTEGRATION_ID = "mastodon" as const;
export const MASTODON_AUTH = "none" as const;
export const MASTODON_IDENTITY_KEY = "user" as const;
export const MASTODON_WIDGET_IDS = [
  "mastodon-profile",
  "mastodon-posts",
] as const;
export const MASTODON_DEFAULT_WIDGET_IDS = ["mastodon-profile"] as const;
export const MASTODON_MISSING_TOKEN_OUTCOME = "render" as const;

export const MASTODON_WIDGET_INTEGRATIONS = {
  "mastodon-profile": [MASTODON_INTEGRATION_ID],
  "mastodon-posts": [MASTODON_INTEGRATION_ID],
} as const;

export const MASTODON_LOOKUP_PATH = "/api/v1/accounts/lookup";
export const MASTODON_STATUSES_PATH_PREFIX = "/api/v1/accounts";
export const MASTODON_USER_AGENT = "profile-bits";
export const MASTODON_TIMEOUT_MS = 10_000;
export const MASTODON_MAX_BYTES = 1_048_576;
export const MASTODON_MAX_REDIRECTS = 5;
export const MASTODON_REDIRECT = "manual" as const;
export const MASTODON_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const MASTODON_PROFILE_FILENAME_DEFAULT = "mastodon-profile";
export const MASTODON_POSTS_FILENAME_DEFAULT = "mastodon-posts";
export const MASTODON_ANIMATE_DEFAULT = false;

export const MastodonProfileOptionsSchema = z.strictObject({
  filename: z.string().default(MASTODON_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(MASTODON_ANIMATE_DEFAULT),
});
export type MastodonProfileOptions = z.infer<
  typeof MastodonProfileOptionsSchema
>;

export const MastodonPostsOptionsSchema = z.strictObject({
  filename: z.string().default(MASTODON_POSTS_FILENAME_DEFAULT),
  animate: z.boolean().default(MASTODON_ANIMATE_DEFAULT),
});
export type MastodonPostsOptions = z.infer<typeof MastodonPostsOptionsSchema>;

export const MastodonWidgetsConfigSchema = z.strictObject({
  "mastodon-profile": MastodonProfileOptionsSchema.optional(),
  "mastodon-posts": MastodonPostsOptionsSchema.optional(),
});
export type MastodonWidgetsConfig = z.infer<typeof MastodonWidgetsConfigSchema>;

const InstanceHostSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      !value.includes("://") &&
      !value.includes("/") &&
      !value.includes("?") &&
      !value.includes("#") &&
      !value.includes("@") &&
      !/\s/.test(value),
    "host must be a hostname",
  );

/** Yaml `plugins.mastodon`. Identity is `user` plus required `host`. */
export const MastodonPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  host: InstanceHostSchema,
  widgets: MastodonWidgetsConfigSchema.optional(),
});
export type MastodonPluginConfig = z.infer<typeof MastodonPluginConfigSchema>;
