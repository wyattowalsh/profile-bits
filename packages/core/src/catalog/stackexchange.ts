import * as z from "zod";

/**
 * Stack Exchange pack catalog. This module does not import `types.ts`.
 * Auth is required query-key. A missing token is `fail_job` before any
 * request. The site is always stackoverflow and is not a yaml key.
 * GET https://api.stackexchange.com/2.3/users/{id}
 * GET https://api.stackexchange.com/2.3/users/{id}/answers
 */

export const STACKEXCHANGE_PLUGIN_ID = "stackexchange" as const;
export const STACKEXCHANGE_INTEGRATION_ID = "stackexchange" as const;
export const STACKEXCHANGE_AUTH = "required" as const;
export const STACKEXCHANGE_IDENTITY_KEY = "id" as const;
export const STACKEXCHANGE_SITE = "stackoverflow" as const;
export const STACKEXCHANGE_WIDGET_IDS = [
  "stack-reputation",
  "stack-answers",
] as const;
export const STACKEXCHANGE_DEFAULT_WIDGET_IDS = ["stack-reputation"] as const;
export const STACKEXCHANGE_MISSING_TOKEN_OUTCOME = "fail_job" as const;

export const STACKEXCHANGE_WIDGET_INTEGRATIONS = {
  "stack-reputation": [STACKEXCHANGE_INTEGRATION_ID],
  "stack-answers": [STACKEXCHANGE_INTEGRATION_ID],
} as const;

export const STACKEXCHANGE_ORIGIN = "https://api.stackexchange.com";
export const STACKEXCHANGE_HOST = "api.stackexchange.com";
export const STACKEXCHANGE_USERS_PATH = "/2.3/users";
export const STACKEXCHANGE_USER_AGENT = "profile-bits";
export const STACKEXCHANGE_TIMEOUT_MS = 10_000;
export const STACKEXCHANGE_MAX_BYTES = 1_048_576;
export const STACKEXCHANGE_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const STACKEXCHANGE_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const STACKEXCHANGE_REPUTATION_FILENAME_DEFAULT = "stack-reputation";
export const STACKEXCHANGE_ANSWERS_FILENAME_DEFAULT = "stack-answers";
export const STACKEXCHANGE_ANIMATE_DEFAULT = false;

export const StackReputationOptionsSchema = z.strictObject({
  filename: z.string().default(STACKEXCHANGE_REPUTATION_FILENAME_DEFAULT),
  animate: z.boolean().default(STACKEXCHANGE_ANIMATE_DEFAULT),
});
export type StackReputationOptions = z.infer<
  typeof StackReputationOptionsSchema
>;

export const StackAnswersOptionsSchema = z.strictObject({
  filename: z.string().default(STACKEXCHANGE_ANSWERS_FILENAME_DEFAULT),
  animate: z.boolean().default(STACKEXCHANGE_ANIMATE_DEFAULT),
});
export type StackAnswersOptions = z.infer<typeof StackAnswersOptionsSchema>;

export const StackexchangeWidgetsConfigSchema = z.strictObject({
  "stack-reputation": StackReputationOptionsSchema.optional(),
  "stack-answers": StackAnswersOptionsSchema.optional(),
});
export type StackexchangeWidgetsConfig = z.infer<
  typeof StackexchangeWidgetsConfigSchema
>;

/** Yaml `plugins.stackexchange`. Identity key is `id`. No `site` key. */
export const StackexchangePluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  token_env: z.string().trim().min(1).optional(),
  widgets: StackexchangeWidgetsConfigSchema.optional(),
});
export type StackexchangePluginConfig = z.infer<
  typeof StackexchangePluginConfigSchema
>;
