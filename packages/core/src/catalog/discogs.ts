import * as z from "zod";

/**
 * Discogs pack catalog. This module does not import `types.ts`.
 * Auth is required query-key. The token is a client argument and a query
 * parameter named `token`. There is no Authorization header and no Action input.
 * A missing token is `fail_job` before the request.
 * GET https://api.discogs.com/users/{id}
 * User-Agent profile-bits.
 */

export const DISCOGS_PLUGIN_ID = "discogs" as const;
export const DISCOGS_INTEGRATION_ID = "discogs" as const;
export const DISCOGS_AUTH = "required" as const;
export const DISCOGS_AUTH_SCHEME = "query-key" as const;
export const DISCOGS_TOKEN_PARAM = "token" as const;
/** Yaml / client identity field. Discogs username. */
export const DISCOGS_IDENTITY_KEY = "id" as const;
export const DISCOGS_WIDGET_IDS = [
  "discogs-profile",
  "discogs-collection",
] as const;
export const DISCOGS_DEFAULT_WIDGET_IDS = ["discogs-profile"] as const;
export const DISCOGS_MISSING_TOKEN_OUTCOME = "fail_job" as const;

export const DISCOGS_WIDGET_INTEGRATIONS = {
  "discogs-profile": [DISCOGS_INTEGRATION_ID],
  "discogs-collection": [DISCOGS_INTEGRATION_ID],
} as const;

export const DISCOGS_ORIGIN = "https://api.discogs.com";
export const DISCOGS_USERS_PATH = "/users/";
export const DISCOGS_USERS_URL = `${DISCOGS_ORIGIN}${DISCOGS_USERS_PATH}`;
export const DISCOGS_USER_AGENT = "profile-bits";
export const DISCOGS_ACCEPT = "application/json";
export const DISCOGS_TIMEOUT_MS = 10_000;
export const DISCOGS_MAX_BYTES = 1_048_576;
export const DISCOGS_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const DISCOGS_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const DISCOGS_PROFILE_FILENAME_DEFAULT = "discogs-profile";
export const DISCOGS_COLLECTION_FILENAME_DEFAULT = "discogs-collection";
export const DISCOGS_ANIMATE_DEFAULT = false;

const DISCOGS_TOKEN_ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Env var name, not a token value. Optional. No Action input. */
export const DiscogsTokenEnvSchema = z
  .string()
  .trim()
  .min(1)
  .regex(
    DISCOGS_TOKEN_ENV_NAME,
    "token_env must be an environment variable name",
  )
  .refine((value) => !value.toUpperCase().startsWith("INPUT_"), {
    message: "token_env must not be an INPUT_* name",
  });

export const DiscogsProfileOptionsSchema = z.strictObject({
  filename: z.string().default(DISCOGS_PROFILE_FILENAME_DEFAULT),
  animate: z.boolean().default(DISCOGS_ANIMATE_DEFAULT),
});
export type DiscogsProfileOptions = z.infer<typeof DiscogsProfileOptionsSchema>;

export const DiscogsCollectionOptionsSchema = z.strictObject({
  filename: z.string().default(DISCOGS_COLLECTION_FILENAME_DEFAULT),
  animate: z.boolean().default(DISCOGS_ANIMATE_DEFAULT),
});
export type DiscogsCollectionOptions = z.infer<
  typeof DiscogsCollectionOptionsSchema
>;

export const DiscogsWidgetsConfigSchema = z.strictObject({
  "discogs-profile": DiscogsProfileOptionsSchema.optional(),
  "discogs-collection": DiscogsCollectionOptionsSchema.optional(),
});
export type DiscogsWidgetsConfig = z.infer<typeof DiscogsWidgetsConfigSchema>;

/** Yaml `plugins.discogs`. Identity key is `id`. Token stays out of yaml. */
export const DiscogsPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  token_env: DiscogsTokenEnvSchema.optional(),
  widgets: DiscogsWidgetsConfigSchema.optional(),
});
export type DiscogsPluginConfig = z.infer<typeof DiscogsPluginConfigSchema>;
