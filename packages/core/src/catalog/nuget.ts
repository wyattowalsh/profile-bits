import * as z from "zod";

/**
 * NuGet pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://azuresearch-usnc.nuget.org/query
 */

export const NUGET_PLUGIN_ID = "nuget" as const;
export const NUGET_INTEGRATION_ID = "nuget" as const;
export const NUGET_AUTH = "none" as const;
export const NUGET_IDENTITY_KEY = "package" as const;
export const NUGET_WIDGET_IDS = [
  "nuget-package",
  "nuget-downloads",
] as const;
export const NUGET_DEFAULT_WIDGET_IDS = ["nuget-package"] as const;
export const NUGET_MISSING_TOKEN_OUTCOME = "render" as const;

export const NUGET_WIDGET_INTEGRATIONS = {
  "nuget-package": [NUGET_INTEGRATION_ID],
  "nuget-downloads": [NUGET_INTEGRATION_ID],
} as const;

export const NUGET_ORIGIN = "https://azuresearch-usnc.nuget.org";
export const NUGET_QUERY_PATH = "/query";
export const NUGET_USER_AGENT = "profile-bits";
export const NUGET_TIMEOUT_MS = 10_000;
export const NUGET_MAX_BYTES = 1_048_576;
export const NUGET_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const NUGET_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const NUGET_PACKAGE_FILENAME_DEFAULT = "nuget-package";
export const NUGET_DOWNLOADS_FILENAME_DEFAULT = "nuget-downloads";
export const NUGET_ANIMATE_DEFAULT = false;

export const NugetPackageOptionsSchema = z.strictObject({
  filename: z.string().default(NUGET_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(NUGET_ANIMATE_DEFAULT),
});
export type NugetPackageOptions = z.infer<typeof NugetPackageOptionsSchema>;

export const NugetDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(NUGET_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(NUGET_ANIMATE_DEFAULT),
});
export type NugetDownloadsOptions = z.infer<
  typeof NugetDownloadsOptionsSchema
>;

export const NugetWidgetsConfigSchema = z.strictObject({
  "nuget-package": NugetPackageOptionsSchema.optional(),
  "nuget-downloads": NugetDownloadsOptionsSchema.optional(),
});
export type NugetWidgetsConfig = z.infer<
  typeof NugetWidgetsConfigSchema
>;

/** Yaml `plugins.nuget`. Identity key is `package`. */
export const NugetPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: NugetWidgetsConfigSchema.optional(),
});
export type NugetPluginConfig = z.infer<
  typeof NugetPluginConfigSchema
>;
