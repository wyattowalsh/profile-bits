/**
 * Unwired Codewars pack contract.
 * Auth none. Yaml identity key is `user`. Not registered in `types.ts`.
 */
import { z } from "zod";

export const CODEWARS_PLUGIN_ID = "codewars" as const;
export const CODEWARS_INTEGRATION_ID = "codewars" as const;
export const CODEWARS_AUTH = "none" as const;
/** Yaml / client identity field. The API path parameter is `{user}`. */
export const CODEWARS_IDENTITY_KEY = "user" as const;

export const CODEWARS_HONOR_WIDGET_ID = "codewars-honor" as const;
export const CODEWARS_KATA_WIDGET_ID = "codewars-kata" as const;

export const CODEWARS_WIDGET_IDS = [
  CODEWARS_HONOR_WIDGET_ID,
  CODEWARS_KATA_WIDGET_ID,
] as const;

/** Default when the pack is on and no widget list is set. */
export const CODEWARS_PACK_DEFAULT_WIDGETS = [
  CODEWARS_HONOR_WIDGET_ID,
] as const;

export const CODEWARS_WIDGET_INTEGRATIONS = {
  "codewars-honor": [CODEWARS_INTEGRATION_ID],
  "codewars-kata": [CODEWARS_INTEGRATION_ID],
} as const satisfies Readonly<Record<string, readonly ["codewars"]>>;

export const CODEWARS_ORIGIN = "https://www.codewars.com";
export const CODEWARS_USERS_PATH = "/api/v1/users/";
export const CODEWARS_USERS_URL = `${CODEWARS_ORIGIN}${CODEWARS_USERS_PATH}`;

export const CODEWARS_TIMEOUT_MS = 10_000;
export const CODEWARS_MAX_BYTES = 1_048_576;
export const CODEWARS_REDIRECT = "error" as const;

/** Public statuses that fail the widget. 403 and 429 are not backoff. */
export const CODEWARS_FAIL_WIDGET_STATUSES = [404, 401, 403, 429] as const;

export const CodewarsWidgetOptionsSchema = z.strictObject({
  filename: z.string().min(1).optional(),
  animate: z.boolean().optional(),
});
export type CodewarsWidgetOptions = z.infer<typeof CodewarsWidgetOptionsSchema>;

export const CodewarsWidgetsConfigSchema = z.strictObject({
  "codewars-honor": CodewarsWidgetOptionsSchema.optional(),
  "codewars-kata": CodewarsWidgetOptionsSchema.optional(),
});
export type CodewarsWidgetsConfig = z.infer<typeof CodewarsWidgetsConfigSchema>;

export const CodewarsPluginConfigSchema = z.strictObject({
  user: z.string().min(1).optional(),
  widgets: CodewarsWidgetsConfigSchema.optional(),
});
export type CodewarsPluginConfig = z.infer<typeof CodewarsPluginConfigSchema>;
