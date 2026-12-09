import * as z from "zod";

/**
 * Packagist pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://repo.packagist.org/p2/{vendor}/{pkg}.json
 */

export const PACKAGIST_PLUGIN_ID = "packagist" as const;
export const PACKAGIST_INTEGRATION_ID = "packagist" as const;
export const PACKAGIST_AUTH = "none" as const;
export const PACKAGIST_IDENTITY_KEY = "package" as const;
export const PACKAGIST_WIDGET_IDS = [
  "packagist-package",
  "packagist-downloads",
] as const;
export const PACKAGIST_DEFAULT_WIDGET_IDS = ["packagist-package"] as const;
export const PACKAGIST_MISSING_TOKEN_OUTCOME = "render" as const;

export const PACKAGIST_WIDGET_INTEGRATIONS = {
  "packagist-package": [PACKAGIST_INTEGRATION_ID],
  "packagist-downloads": [PACKAGIST_INTEGRATION_ID],
} as const;

export const PACKAGIST_ORIGIN = "https://repo.packagist.org";
export const PACKAGIST_PACKAGE_PREFIX = "/p2/";
export const PACKAGIST_USER_AGENT = "profile-bits";
export const PACKAGIST_TIMEOUT_MS = 10_000;
export const PACKAGIST_MAX_BYTES = 1_048_576;
export const PACKAGIST_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const PACKAGIST_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const PACKAGIST_PACKAGE_FILENAME_DEFAULT = "packagist-package";
export const PACKAGIST_DOWNLOADS_FILENAME_DEFAULT = "packagist-downloads";
export const PACKAGIST_ANIMATE_DEFAULT = false;

export const PackagistPackageOptionsSchema = z.strictObject({
  filename: z.string().default(PACKAGIST_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(PACKAGIST_ANIMATE_DEFAULT),
});
export type PackagistPackageOptions = z.infer<
  typeof PackagistPackageOptionsSchema
>;

export const PackagistDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(PACKAGIST_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(PACKAGIST_ANIMATE_DEFAULT),
});
export type PackagistDownloadsOptions = z.infer<
  typeof PackagistDownloadsOptionsSchema
>;

export const PackagistWidgetsConfigSchema = z.strictObject({
  "packagist-package": PackagistPackageOptionsSchema.optional(),
  "packagist-downloads": PackagistDownloadsOptionsSchema.optional(),
});
export type PackagistWidgetsConfig = z.infer<
  typeof PackagistWidgetsConfigSchema
>;

/** Yaml `plugins.packagist`. Identity key is `package`. */
export const PackagistPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: PackagistWidgetsConfigSchema.optional(),
});
export type PackagistPluginConfig = z.infer<typeof PackagistPluginConfigSchema>;
