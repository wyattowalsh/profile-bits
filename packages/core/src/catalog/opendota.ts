import * as z from "zod";

/**
 * OpenDota pack catalog. Zod only. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://api.opendota.com/api/players/{id}
 * GET https://api.opendota.com/api/players/{id}/heroes
 */

export const OPENDOTA_PLUGIN_ID = "opendota" as const;
export const OPENDOTA_INTEGRATION_ID = "opendota" as const;
export const OPENDOTA_AUTH = "none" as const;
/** Yaml / client identity field. The API path parameter is the account id. */
export const OPENDOTA_IDENTITY_KEY = "id" as const;
export const OPENDOTA_WIDGET_IDS = [
  "opendota-player",
  "opendota-heroes",
] as const;
export const OPENDOTA_DEFAULT_WIDGET_IDS = ["opendota-player"] as const;
export const OPENDOTA_MISSING_TOKEN_OUTCOME = "render" as const;

export const OPENDOTA_WIDGET_INTEGRATIONS = {
  "opendota-player": [OPENDOTA_INTEGRATION_ID],
  "opendota-heroes": [OPENDOTA_INTEGRATION_ID],
} as const;

export const OPENDOTA_ORIGIN = "https://api.opendota.com";
export const OPENDOTA_HOST = "api.opendota.com";
export const OPENDOTA_PLAYER_PATH = "/api/players";
export const OPENDOTA_USER_AGENT = "profile-bits";
export const OPENDOTA_ACCEPT = "application/json";
export const OPENDOTA_TIMEOUT_MS = 10_000;
export const OPENDOTA_MAX_BYTES = 1_048_576;
export const OPENDOTA_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const OPENDOTA_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const OPENDOTA_PLAYER_FILENAME_DEFAULT = "opendota-player";
export const OPENDOTA_HEROES_FILENAME_DEFAULT = "opendota-heroes";
export const OPENDOTA_ANIMATE_DEFAULT = false;

export const OpendotaPlayerOptionsSchema = z.strictObject({
  filename: z.string().default(OPENDOTA_PLAYER_FILENAME_DEFAULT),
  animate: z.boolean().default(OPENDOTA_ANIMATE_DEFAULT),
});
export type OpendotaPlayerOptions = z.infer<typeof OpendotaPlayerOptionsSchema>;

export const OpendotaHeroesOptionsSchema = z.strictObject({
  filename: z.string().default(OPENDOTA_HEROES_FILENAME_DEFAULT),
  animate: z.boolean().default(OPENDOTA_ANIMATE_DEFAULT),
});
export type OpendotaHeroesOptions = z.infer<typeof OpendotaHeroesOptionsSchema>;

export const OpendotaWidgetsConfigSchema = z.strictObject({
  "opendota-player": OpendotaPlayerOptionsSchema.optional(),
  "opendota-heroes": OpendotaHeroesOptionsSchema.optional(),
});
export type OpendotaWidgetsConfig = z.infer<typeof OpendotaWidgetsConfigSchema>;

/** Yaml `plugins.opendota`. Identity key is `id` (account id). */
export const OpendotaPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: OpendotaWidgetsConfigSchema.optional(),
});
export type OpendotaPluginConfig = z.infer<typeof OpendotaPluginConfigSchema>;
