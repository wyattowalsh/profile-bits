import * as z from "zod";

/**
 * RubyGems pack catalog. Auth is none: a missing token is not fail_job.
 * Identity key is `package`. Widget config is an object, not an id array.
 * This module does not import types.ts.
 * GET https://rubygems.org/api/v1/gems/{gem}.json
 */

export const RUBYGEMS_PLUGIN_ID = "rubygems" as const;
export const RUBYGEMS_INTEGRATION_ID = "rubygems" as const;
export const RUBYGEMS_AUTH = "none" as const;
export const RUBYGEMS_IDENTITY_KEY = "package" as const;
export const RUBYGEMS_WIDGET_IDS = [
  "rubygems-gem",
  "rubygems-downloads",
] as const;
export const RUBYGEMS_DEFAULT_WIDGET_IDS = ["rubygems-gem"] as const;
export const RUBYGEMS_MISSING_TOKEN_OUTCOME = "render" as const;

export const RUBYGEMS_WIDGET_INTEGRATIONS = {
  "rubygems-gem": [RUBYGEMS_INTEGRATION_ID],
  "rubygems-downloads": [RUBYGEMS_INTEGRATION_ID],
} as const;

export const RUBYGEMS_ORIGIN = "https://rubygems.org";
export const RUBYGEMS_GEMS_PREFIX = "/api/v1/gems/";
export const RUBYGEMS_USER_AGENT = "profile-bits";
export const RUBYGEMS_TIMEOUT_MS = 10_000;
export const RUBYGEMS_MAX_BYTES = 1_048_576;
export const RUBYGEMS_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const RUBYGEMS_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const RUBYGEMS_GEM_FILENAME_DEFAULT = "rubygems-gem";
export const RUBYGEMS_DOWNLOADS_FILENAME_DEFAULT = "rubygems-downloads";
export const RUBYGEMS_ANIMATE_DEFAULT = false;

export const RubygemsGemOptionsSchema = z.strictObject({
  filename: z.string().default(RUBYGEMS_GEM_FILENAME_DEFAULT),
  animate: z.boolean().default(RUBYGEMS_ANIMATE_DEFAULT),
});
export type RubygemsGemOptions = z.infer<typeof RubygemsGemOptionsSchema>;

export const RubygemsDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(RUBYGEMS_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(RUBYGEMS_ANIMATE_DEFAULT),
});
export type RubygemsDownloadsOptions = z.infer<
  typeof RubygemsDownloadsOptionsSchema
>;

export const RubygemsWidgetsConfigSchema = z.strictObject({
  "rubygems-gem": RubygemsGemOptionsSchema.optional(),
  "rubygems-downloads": RubygemsDownloadsOptionsSchema.optional(),
});
export type RubygemsWidgetsConfig = z.infer<
  typeof RubygemsWidgetsConfigSchema
>;

/** Yaml `plugins.rubygems`. Identity key is `package`. */
export const RubygemsPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: RubygemsWidgetsConfigSchema.optional(),
});
export type RubygemsPluginConfig = z.infer<
  typeof RubygemsPluginConfigSchema
>;
