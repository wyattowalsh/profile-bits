import * as z from "zod";

/**
 * Lemmy pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * Instance host is required. GET https://{host}/api/v3/user
 * User-supplied hosts use the http SSRF gate (https, public unicast,
 * redirect manual, hop cap).
 */

export const LEMMY_PLUGIN_ID = "lemmy" as const;
export const LEMMY_INTEGRATION_ID = "lemmy" as const;
export const LEMMY_AUTH = "none" as const;
export const LEMMY_IDENTITY_KEY = "user" as const;
export const LEMMY_WIDGET_IDS = ["lemmy-profile", "lemmy-posts"] as const;
export const LEMMY_DEFAULT_WIDGET_IDS = ["lemmy-profile"] as const;
export const LEMMY_MISSING_TOKEN_OUTCOME = "render" as const;

export const LEMMY_WIDGET_INTEGRATIONS = {
  "lemmy-profile": [LEMMY_INTEGRATION_ID],
  "lemmy-posts": [LEMMY_INTEGRATION_ID],
} as const;

export const LEMMY_USER_PATH = "/api/v3/user";
export const LEMMY_USER_AGENT = "profile-bits";
export const LEMMY_TIMEOUT_MS = 10_000;
export const LEMMY_MAX_BYTES = 1_048_576;
export const LEMMY_MAX_REDIRECTS = 5;
export const LEMMY_REDIRECT = "manual" as const;
export const LEMMY_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const LEMMY_PROFILE_FILENAME_DEFAULT = "lemmy-profile";
export const LEMMY_POSTS_FILENAME_DEFAULT = "lemmy-posts";
export const LEMMY_ANIMATE_DEFAULT = false;

export const LemmyProfileOptionsSchema = z.strictObject({
  filename: z.string().default(LEMMY_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(LEMMY_ANIMATE_DEFAULT),
});
export type LemmyProfileOptions = z.infer<typeof LemmyProfileOptionsSchema>;

export const LemmyPostsOptionsSchema = z.strictObject({
  filename: z.string().default(LEMMY_POSTS_FILENAME_DEFAULT),
  animate: z.boolean().default(LEMMY_ANIMATE_DEFAULT),
});
export type LemmyPostsOptions = z.infer<typeof LemmyPostsOptionsSchema>;

export const LemmyWidgetsConfigSchema = z.strictObject({
  "lemmy-profile": LemmyProfileOptionsSchema.optional(),
  "lemmy-posts": LemmyPostsOptionsSchema.optional(),
});
export type LemmyWidgetsConfig = z.infer<typeof LemmyWidgetsConfigSchema>;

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

/** Yaml `plugins.lemmy`. Identity is `user` plus required `host`. */
export const LemmyPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  host: InstanceHostSchema,
  widgets: LemmyWidgetsConfigSchema.optional(),
});
export type LemmyPluginConfig = z.infer<typeof LemmyPluginConfigSchema>;
