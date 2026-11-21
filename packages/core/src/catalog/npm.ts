/**
 * npm pack catalog. Auth none.
 * Identity key is `package` (the npm package name), not `user`.
 * Widget config is an object of optional `{ filename, animate }` entries,
 * not a widget-id array. Omitted `widgets` resolve to npm-downloads.
 * The catalog module does not import `types.ts`.
 */
import { z } from "zod";

export const NPM_PLUGIN_ID = "npm" as const;
export const NPM_INTEGRATION_ID = "npm" as const;
export const NPM_AUTH = "none" as const;
/** Yaml / client identity field. The registry path parameter is the package name. */
export const NPM_IDENTITY_KEY = "package" as const;

export const NPM_WIDGET_IDS = ["npm-downloads", "npm-package"] as const;
export type NpmWidgetId = (typeof NPM_WIDGET_IDS)[number];

/** Default when the pack is on and no widget object enables a list. */
export const NPM_PACK_DEFAULT_WIDGETS = [
  "npm-downloads",
] as const satisfies readonly NpmWidgetId[];

export const NPM_WIDGET_INTEGRATIONS = {
  "npm-downloads": [NPM_INTEGRATION_ID],
  "npm-package": [NPM_INTEGRATION_ID],
} as const satisfies Record<NpmWidgetId, readonly [typeof NPM_INTEGRATION_ID]>;

export const NPM_DOWNLOADS_FILENAME_DEFAULT = "npm-downloads";
export const NPM_PACKAGE_FILENAME_DEFAULT = "npm-package";
export const NPM_ANIMATE_DEFAULT = false;

export const NpmDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(NPM_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(NPM_ANIMATE_DEFAULT),
});
export type NpmDownloadsOptions = z.infer<typeof NpmDownloadsOptionsSchema>;

export const NpmPackageOptionsSchema = z.strictObject({
  filename: z.string().default(NPM_PACKAGE_FILENAME_DEFAULT),
  animate: z.boolean().default(NPM_ANIMATE_DEFAULT),
});
export type NpmPackageOptions = z.infer<typeof NpmPackageOptionsSchema>;

export const NpmWidgetsConfigSchema = z.strictObject({
  "npm-downloads": NpmDownloadsOptionsSchema.optional(),
  "npm-package": NpmPackageOptionsSchema.optional(),
});
export type NpmWidgetsConfig = z.infer<typeof NpmWidgetsConfigSchema>;

/** Yaml `plugins.npm`. Identity key is `package`. */
export const NpmPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: NpmWidgetsConfigSchema.optional(),
});
export type NpmPluginConfig = z.infer<typeof NpmPluginConfigSchema>;
