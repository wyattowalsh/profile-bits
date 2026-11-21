/**
 * Unwired PyPI pack contract.
 * Auth none. Yaml identity key is `package` (project name), required.
 * Widget config is an object of optional option objects, not a widget-id array.
 * Registered from `types.ts`. The catalog module does not import it.
 */
import { z } from "zod";

export const PYPI_PLUGIN_ID = "pypi" as const;
export const PYPI_INTEGRATION_ID = "pypi" as const;
export const PYPI_AUTH = "none" as const;
/** Yaml / client identity field. The API path parameter is the project name. */
export const PYPI_IDENTITY_KEY = "package" as const;

export const PYPI_DOWNLOADS_WIDGET_ID = "pypi-downloads" as const;
export const PYPI_PROJECT_WIDGET_ID = "pypi-project" as const;

export const PYPI_WIDGET_IDS = [
  PYPI_DOWNLOADS_WIDGET_ID,
  PYPI_PROJECT_WIDGET_ID,
] as const;

/** Default when the pack is on and no widget object enables a list. */
export const PYPI_PACK_DEFAULT_WIDGETS = [PYPI_DOWNLOADS_WIDGET_ID] as const;

export const PYPI_WIDGET_INTEGRATIONS = {
  "pypi-downloads": [PYPI_INTEGRATION_ID],
  "pypi-project": [PYPI_INTEGRATION_ID],
} as const satisfies Readonly<
  Record<
    (typeof PYPI_WIDGET_IDS)[number],
    readonly [typeof PYPI_INTEGRATION_ID]
  >
>;

export const PYPI_RECENT_ORIGIN = "https://pypistats.org";
export const PYPI_RECENT_PATH = "/api/packages/";
export const PYPI_RECENT_URL = `${PYPI_RECENT_ORIGIN}${PYPI_RECENT_PATH}`;

export const PYPI_JSON_ORIGIN = "https://pypi.org";
export const PYPI_JSON_PATH = "/pypi/";
export const PYPI_JSON_URL = `${PYPI_JSON_ORIGIN}${PYPI_JSON_PATH}`;

export const PYPI_TIMEOUT_MS = 10_000;
export const PYPI_MAX_BYTES = 1_048_576;
export const PYPI_REDIRECT = "error" as const;

/** Public statuses that fail the widget. 403 and 429 are not backoff. */
export const PYPI_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const PYPI_DOWNLOADS_FILENAME_DEFAULT = "pypi-downloads";
export const PYPI_PROJECT_FILENAME_DEFAULT = "pypi-project";
export const PYPI_ANIMATE_DEFAULT = false;

export const PypiDownloadsOptionsSchema = z.strictObject({
  filename: z.string().default(PYPI_DOWNLOADS_FILENAME_DEFAULT),
  animate: z.boolean().default(PYPI_ANIMATE_DEFAULT),
});
export type PypiDownloadsOptions = z.infer<typeof PypiDownloadsOptionsSchema>;

export const PypiProjectOptionsSchema = z.strictObject({
  filename: z.string().default(PYPI_PROJECT_FILENAME_DEFAULT),
  animate: z.boolean().default(PYPI_ANIMATE_DEFAULT),
});
export type PypiProjectOptions = z.infer<typeof PypiProjectOptionsSchema>;

export const PypiWidgetsConfigSchema = z.strictObject({
  "pypi-downloads": PypiDownloadsOptionsSchema.optional(),
  "pypi-project": PypiProjectOptionsSchema.optional(),
});
export type PypiWidgetsConfig = z.infer<typeof PypiWidgetsConfigSchema>;

/** Yaml `plugins.pypi`. Identity key is `package` (PyPI project name). */
export const PypiPluginConfigSchema = z.strictObject({
  package: z
    .string()
    .min(1)
    .refine((value) => value.trim() !== "", {
      message: "package is required",
    }),
  widgets: PypiWidgetsConfigSchema.optional(),
});
export type PypiPluginConfig = z.infer<typeof PypiPluginConfigSchema>;
