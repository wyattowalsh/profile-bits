import * as z from "zod";

/**
 * ScoreSaber pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://scoresaber.com/api/player/{id}/full
 * GET https://scoresaber.com/api/player/{id}/scores
 */

export const SCORESABER_PLUGIN_ID = "scoresaber" as const;
export const SCORESABER_INTEGRATION_ID = "scoresaber" as const;
export const SCORESABER_AUTH = "none" as const;
/** Yaml / client identity field. ScoreSaber player id. */
export const SCORESABER_IDENTITY_KEY = "id" as const;
export const SCORESABER_WIDGET_IDS = [
  "scoresaber-player",
  "scoresaber-scores",
] as const;
export const SCORESABER_DEFAULT_WIDGET_IDS = ["scoresaber-player"] as const;
export const SCORESABER_MISSING_TOKEN_OUTCOME = "render" as const;

export const SCORESABER_WIDGET_INTEGRATIONS = {
  "scoresaber-player": [SCORESABER_INTEGRATION_ID],
  "scoresaber-scores": [SCORESABER_INTEGRATION_ID],
} as const;

export const SCORESABER_ORIGIN = "https://scoresaber.com";
export const SCORESABER_PLAYER_PATH = "/api/player/";
export const SCORESABER_PLAYER_URL = `${SCORESABER_ORIGIN}${SCORESABER_PLAYER_PATH}`;
export const SCORESABER_USER_AGENT = "profile-bits";
export const SCORESABER_ACCEPT = "application/json";
export const SCORESABER_TIMEOUT_MS = 10_000;
export const SCORESABER_MAX_BYTES = 1_048_576;
export const SCORESABER_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const SCORESABER_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const SCORESABER_PLAYER_FILENAME_DEFAULT = "scoresaber-player";
export const SCORESABER_SCORES_FILENAME_DEFAULT = "scoresaber-scores";
export const SCORESABER_ANIMATE_DEFAULT = false;

export const ScoresaberPlayerOptionsSchema = z.strictObject({
  filename: z.string().default(SCORESABER_PLAYER_FILENAME_DEFAULT),
  animate: z.boolean().default(SCORESABER_ANIMATE_DEFAULT),
});
export type ScoresaberPlayerOptions = z.infer<
  typeof ScoresaberPlayerOptionsSchema
>;

export const ScoresaberScoresOptionsSchema = z.strictObject({
  filename: z.string().default(SCORESABER_SCORES_FILENAME_DEFAULT),
  animate: z.boolean().default(SCORESABER_ANIMATE_DEFAULT),
});
export type ScoresaberScoresOptions = z.infer<
  typeof ScoresaberScoresOptionsSchema
>;

export const ScoresaberWidgetsConfigSchema = z.strictObject({
  "scoresaber-player": ScoresaberPlayerOptionsSchema.optional(),
  "scoresaber-scores": ScoresaberScoresOptionsSchema.optional(),
});
export type ScoresaberWidgetsConfig = z.infer<
  typeof ScoresaberWidgetsConfigSchema
>;

/** Yaml `plugins.scoresaber`. Identity key is `id`. */
export const ScoresaberPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: ScoresaberWidgetsConfigSchema.optional(),
});
export type ScoresaberPluginConfig = z.infer<
  typeof ScoresaberPluginConfigSchema
>;
