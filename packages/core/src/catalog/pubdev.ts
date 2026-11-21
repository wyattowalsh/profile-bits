import * as z from "zod";

/**
 * pub.dev pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://pub.dev/api/packages/{name}
 * GET https://pub.dev/api/packages/{name}/score
 */

export const PUBDEV_PLUGIN_ID = "pubdev" as const;
export const PUBDEV_INTEGRATION_ID = "pubdev" as const;
export const PUBDEV_AUTH = "none" as const;
export const PUBDEV_IDENTITY_KEY = "package" as const;
export const PUBDEV_WIDGET_IDS = [
  "pub-package",
  "pub-score",
] as const;
export const PUBDEV_DEFAULT_WIDGET_IDS = ["pub-package"] as const;
export const PUBDEV_MISSING_TOKEN_OUTCOME = "render" as const;

export const PUBDEV_WIDGET_INTEGRATIONS = {
  "pub-package": [PUBDEV_INTEGRATION_ID],
  "pub-score": [PUBDEV_INTEGRATION_ID],
} as const;

export const PUBDEV_ORIGIN = "https://pub.dev";
export const PUBDEV_PACKAGE_PREFIX = "/api/packages/";
export const PUBDEV_SCORE_SUFFIX = "/score";
export const PUBDEV_USER_AGENT = "profile-bits";
export const PUBDEV_TIMEOUT_MS = 10_000;
export const PUBDEV_MAX_BYTES = 1_048_576;
export const PUBDEV_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const PUBDEV_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const PUBDEV_PACKAGE_FILENAME_DEFAULT = "pub-package";
export const PUBDEV_SCORE_FILENAME_DEFAULT = "pub-score";
export const PUBDEV_ANIMATE_DEFAULT = false;

export const PubPackageOptionsSchema = z.strictObject({
  filename: z.string().default(PUBDEV_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(PUBDEV_ANIMATE_DEFAULT),
});
export type PubPackageOptions = z.infer<typeof PubPackageOptionsSchema>;

export const PubScoreOptionsSchema = z.strictObject({
  filename: z.string().default(PUBDEV_SCORE_FILENAME_DEFAULT),
  animate: z.boolean().default(PUBDEV_ANIMATE_DEFAULT),
});
export type PubScoreOptions = z.infer<
  typeof PubScoreOptionsSchema
>;

export const PubdevWidgetsConfigSchema = z.strictObject({
  "pub-package": PubPackageOptionsSchema.optional(),
  "pub-score": PubScoreOptionsSchema.optional(),
});
export type PubdevWidgetsConfig = z.infer<
  typeof PubdevWidgetsConfigSchema
>;

/** Yaml `plugins.pubdev`. Identity key is `package`. */
export const PubdevPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: PubdevWidgetsConfigSchema.optional(),
});
export type PubdevPluginConfig = z.infer<
  typeof PubdevPluginConfigSchema
>;
