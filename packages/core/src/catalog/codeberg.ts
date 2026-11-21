import * as z from "zod";

/**
 * Codeberg pack catalog. This module does not import `types.ts`.
 * Auth is optional: a missing token still fetches. It is not `fail_job`.
 * GET https://codeberg.org/api/v1/users/{user}
 * and https://codeberg.org/api/v1/users/{user}/repos
 * redirect: "error". Optional `token_env` is an environment variable name.
 */

export const CODEBERG_PLUGIN_ID = "codeberg" as const;
export const CODEBERG_INTEGRATION_ID = "codeberg" as const;
export const CODEBERG_AUTH = "optional" as const;
export const CODEBERG_IDENTITY_KEY = "user" as const;
export const CODEBERG_WIDGET_IDS = [
  "codeberg-repos",
  "codeberg-stars",
] as const;
export const CODEBERG_DEFAULT_WIDGET_IDS = ["codeberg-repos"] as const;
export const CODEBERG_MISSING_TOKEN_OUTCOME = "render" as const;

export const CODEBERG_WIDGET_INTEGRATIONS = {
  "codeberg-repos": [CODEBERG_INTEGRATION_ID],
  "codeberg-stars": [CODEBERG_INTEGRATION_ID],
} as const;

export const CODEBERG_ORIGIN = "https://codeberg.org";
export const CODEBERG_USERS_PATH = "/api/v1/users";
export const CODEBERG_USER_AGENT = "profile-bits";
export const CODEBERG_TIMEOUT_MS = 10_000;
export const CODEBERG_MAX_BYTES = 1_048_576;
export const CODEBERG_REDIRECT = "error" as const;
export const CODEBERG_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const CODEBERG_REPOS_FILENAME_DEFAULT = "codeberg-repos";
export const CODEBERG_STARS_FILENAME_DEFAULT = "codeberg-stars";
export const CODEBERG_ANIMATE_DEFAULT = false;

const TokenEnvSchema = z
  .string()
  .trim()
  .min(1)
  .regex(
    /^[A-Za-z_][A-Za-z0-9_]*$/,
    "token_env must be an environment variable name",
  )
  .refine((value) => !value.toUpperCase().startsWith("INPUT_"), {
    message: "token_env must not be an INPUT_* name",
  });

export const CodebergReposOptionsSchema = z.strictObject({
  filename: z.string().default(CODEBERG_REPOS_FILENAME_DEFAULT),
  animate: z.boolean().default(CODEBERG_ANIMATE_DEFAULT),
});
export type CodebergReposOptions = z.infer<typeof CodebergReposOptionsSchema>;

export const CodebergStarsOptionsSchema = z.strictObject({
  filename: z.string().default(CODEBERG_STARS_FILENAME_DEFAULT),
  animate: z.boolean().default(CODEBERG_ANIMATE_DEFAULT),
});
export type CodebergStarsOptions = z.infer<typeof CodebergStarsOptionsSchema>;

export const CodebergWidgetsConfigSchema = z.strictObject({
  "codeberg-repos": CodebergReposOptionsSchema.optional(),
  "codeberg-stars": CodebergStarsOptionsSchema.optional(),
});
export type CodebergWidgetsConfig = z.infer<typeof CodebergWidgetsConfigSchema>;

/** Yaml `plugins.codeberg`. Identity key is `user`. `token_env` is optional. */
export const CodebergPluginConfigSchema = z.strictObject({
  user: z.string().trim().min(1),
  token_env: TokenEnvSchema.optional(),
  widgets: CodebergWidgetsConfigSchema.optional(),
});
export type CodebergPluginConfig = z.infer<typeof CodebergPluginConfigSchema>;
