/**
 * Unwired crates.io pack contract.
 * Auth none. Yaml identity key is `package` (crate name). Not registered in `types.ts`.
 */
import { z } from "zod";

export const CRATES_PLUGIN_ID = "crates" as const;
export const CRATES_INTEGRATION_ID = "crates" as const;
export const CRATES_AUTH = "none" as const;
/** Yaml / client identity field. The API path parameter is the crate name. */
export const CRATES_IDENTITY_KEY = "package" as const;

export const CRATES_DOWNLOADS_WIDGET_ID = "crates-downloads" as const;
export const CRATES_CRATE_WIDGET_ID = "crates-crate" as const;

export const CRATES_WIDGET_IDS = [
  CRATES_DOWNLOADS_WIDGET_ID,
  CRATES_CRATE_WIDGET_ID,
] as const;

/** Default when the pack is on and no widget list is set. */
export const CRATES_PACK_DEFAULT_WIDGETS = [
  CRATES_DOWNLOADS_WIDGET_ID,
] as const;

export const CRATES_WIDGET_INTEGRATIONS = {
  "crates-downloads": [CRATES_INTEGRATION_ID],
  "crates-crate": [CRATES_INTEGRATION_ID],
} as const satisfies Readonly<Record<string, readonly ["crates"]>>;

export const CRATES_ORIGIN = "https://crates.io";
export const CRATES_CRATES_PATH = "/api/v1/crates/";
export const CRATES_CRATES_URL = `${CRATES_ORIGIN}${CRATES_CRATES_PATH}`;

export const CRATES_TIMEOUT_MS = 10_000;
export const CRATES_MAX_BYTES = 1_048_576;
export const CRATES_REDIRECT = "error" as const;

/** Public statuses that fail the widget. 403 and 429 are not backoff. */
export const CRATES_FAIL_WIDGET_STATUSES = [404, 401, 403, 429] as const;

export const CratesWidgetOptionsSchema = z.strictObject({
  filename: z.string().min(1).optional(),
  animate: z.boolean().optional(),
});
export type CratesWidgetOptions = z.infer<typeof CratesWidgetOptionsSchema>;

export const CratesWidgetsConfigSchema = z.strictObject({
  "crates-downloads": CratesWidgetOptionsSchema.optional(),
  "crates-crate": CratesWidgetOptionsSchema.optional(),
});
export type CratesWidgetsConfig = z.infer<typeof CratesWidgetsConfigSchema>;

export const CratesPluginConfigSchema = z.strictObject({
  package: z.string().min(1).optional(),
  widgets: CratesWidgetsConfigSchema.optional(),
});
export type CratesPluginConfig = z.infer<typeof CratesPluginConfigSchema>;
