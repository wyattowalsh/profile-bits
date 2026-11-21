import * as z from "zod";

/**
 * CRAN pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://cranlogs.r-pkg.org/downloads/total/last-month/{pkg}
 */

export const CRAN_PLUGIN_ID = "cran" as const;
export const CRAN_INTEGRATION_ID = "cran" as const;
export const CRAN_AUTH = "none" as const;
export const CRAN_IDENTITY_KEY = "package" as const;
export const CRAN_WIDGET_IDS = [
  "cran-package",
  "cran-downloads",
] as const;
export const CRAN_DEFAULT_WIDGET_IDS = ["cran-package"] as const;
export const CRAN_MISSING_TOKEN_OUTCOME = "render" as const;

export const CRAN_WIDGET_INTEGRATIONS = {
  "cran-package": [CRAN_INTEGRATION_ID],
  "cran-downloads": [CRAN_INTEGRATION_ID],
} as const;

export const CRAN_ORIGIN = "https://cranlogs.r-pkg.org";
export const CRAN_TOTAL_PREFIX = "/downloads/total/last-month/";
export const CRAN_USER_AGENT = "profile-bits";
export const CRAN_TIMEOUT_MS = 10_000;
export const CRAN_MAX_BYTES = 1_048_576;
export const CRAN_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const CRAN_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const CRAN_PACKAGE_FILENAME_DEFAULT = "cran-package";
export const CRAN_DOWNLOADS_FILENAME_DEFAULT = "cran-downloads";
export const CRAN_ANIMATE_DEFAULT = false;

export const CranPackageOptionsSchema = z.strictObject({
  filename: z.string().default(CRAN_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(CRAN_ANIMATE_DEFAULT),
});
export type CranPackageOptions = z.infer<typeof CranPackageOptionsSchema>;

export const CranDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(CRAN_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(CRAN_ANIMATE_DEFAULT),
});
export type CranDownloadsOptions = z.infer<
  typeof CranDownloadsOptionsSchema
>;

export const CranWidgetsConfigSchema = z.strictObject({
  "cran-package": CranPackageOptionsSchema.optional(),
  "cran-downloads": CranDownloadsOptionsSchema.optional(),
});
export type CranWidgetsConfig = z.infer<
  typeof CranWidgetsConfigSchema
>;

/** Yaml `plugins.cran`. Identity key is `package`. */
export const CranPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: CranWidgetsConfigSchema.optional(),
});
export type CranPluginConfig = z.infer<
  typeof CranPluginConfigSchema
>;
