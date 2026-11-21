import * as z from "zod";

/**
 * Hex pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://hex.pm/api/packages/{name}
 */

export const HEXPM_PLUGIN_ID = "hexpm" as const;
export const HEXPM_INTEGRATION_ID = "hexpm" as const;
export const HEXPM_AUTH = "none" as const;
export const HEXPM_IDENTITY_KEY = "package" as const;
export const HEXPM_WIDGET_IDS = [
  "hex-package",
  "hex-downloads",
] as const;
export const HEXPM_DEFAULT_WIDGET_IDS = ["hex-package"] as const;
export const HEXPM_MISSING_TOKEN_OUTCOME = "render" as const;

export const HEXPM_WIDGET_INTEGRATIONS = {
  "hex-package": [HEXPM_INTEGRATION_ID],
  "hex-downloads": [HEXPM_INTEGRATION_ID],
} as const;

export const HEXPM_ORIGIN = "https://hex.pm";
export const HEXPM_PACKAGE_PREFIX = "/api/packages/";
export const HEXPM_USER_AGENT = "profile-bits";
export const HEXPM_TIMEOUT_MS = 10_000;
export const HEXPM_MAX_BYTES = 1_048_576;
export const HEXPM_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const HEXPM_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const HEXPM_PACKAGE_FILENAME_DEFAULT = "hex-package";
export const HEXPM_DOWNLOADS_FILENAME_DEFAULT = "hex-downloads";
export const HEXPM_ANIMATE_DEFAULT = false;

export const HexPackageOptionsSchema = z.strictObject({
  filename: z.string().default(HEXPM_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(HEXPM_ANIMATE_DEFAULT),
});
export type HexPackageOptions = z.infer<typeof HexPackageOptionsSchema>;

export const HexDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(HEXPM_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(HEXPM_ANIMATE_DEFAULT),
});
export type HexDownloadsOptions = z.infer<
  typeof HexDownloadsOptionsSchema
>;

export const HexpmWidgetsConfigSchema = z.strictObject({
  "hex-package": HexPackageOptionsSchema.optional(),
  "hex-downloads": HexDownloadsOptionsSchema.optional(),
});
export type HexpmWidgetsConfig = z.infer<
  typeof HexpmWidgetsConfigSchema
>;

/** Yaml `plugins.hexpm`. Identity key is `package`. */
export const HexpmPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: HexpmWidgetsConfigSchema.optional(),
});
export type HexpmPluginConfig = z.infer<
  typeof HexpmPluginConfigSchema
>;
