import * as z from "zod";

/**
 * GitLab pack catalog. This module does not import `types.ts`.
 * Auth is optional: a missing token still fetches.
 * Identity key is `user`. Optional host defaults to gitlab.com.
 * GET https://{host}/api/v4/users
 */

export const GITLAB_PLUGIN_ID = "gitlab" as const;
export const GITLAB_INTEGRATION_ID = "gitlab" as const;
export const GITLAB_AUTH = "optional" as const;
export const GITLAB_IDENTITY_KEY = "user" as const;
export const GITLAB_WIDGET_IDS = [
  "gitlab-projects",
  "gitlab-activity",
] as const;
export const GITLAB_DEFAULT_WIDGET_IDS = ["gitlab-projects"] as const;
export const GITLAB_MISSING_TOKEN_OUTCOME = "render" as const;

export const GITLAB_WIDGET_INTEGRATIONS = {
  "gitlab-projects": [GITLAB_INTEGRATION_ID],
  "gitlab-activity": [GITLAB_INTEGRATION_ID],
} as const;

export const GITLAB_DEFAULT_HOST = "gitlab.com";
export const GITLAB_USERS_PATH = "/api/v4/users";
export const GITLAB_TIMEOUT_MS = 10_000;
export const GITLAB_MAX_BYTES = 1_048_576;
/** User-supplied host. SSRF gate uses manual redirects, not redirect error. */
export const GITLAB_REDIRECT = "manual" as const;
export const GITLAB_USER_AGENT = "profile-bits";
export const GITLAB_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const GITLAB_PROJECTS_FILENAME_DEFAULT = "gitlab-projects";
export const GITLAB_ACTIVITY_FILENAME_DEFAULT = "gitlab-activity";
export const GITLAB_ANIMATE_DEFAULT = false;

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

const HostSchema = z
  .string()
  .trim()
  .min(1)
  .default(GITLAB_DEFAULT_HOST)
  .refine(
    (value) =>
      !value.includes("://") &&
      !value.includes("/") &&
      !value.includes("@") &&
      !value.includes("?") &&
      !value.includes("#") &&
      !value.includes(" ") &&
      !value.includes("\\"),
    { message: "host must be a hostname" },
  );

export const GitlabProjectsOptionsSchema = z.strictObject({
  filename: z.string().default(GITLAB_PROJECTS_FILENAME_DEFAULT),
  animate: z.boolean().default(GITLAB_ANIMATE_DEFAULT),
});
export type GitlabProjectsOptions = z.infer<typeof GitlabProjectsOptionsSchema>;

export const GitlabActivityOptionsSchema = z.strictObject({
  filename: z.string().default(GITLAB_ACTIVITY_FILENAME_DEFAULT),
  animate: z.boolean().default(GITLAB_ANIMATE_DEFAULT),
});
export type GitlabActivityOptions = z.infer<typeof GitlabActivityOptionsSchema>;

export const GitlabWidgetsConfigSchema = z.strictObject({
  "gitlab-projects": GitlabProjectsOptionsSchema.optional(),
  "gitlab-activity": GitlabActivityOptionsSchema.optional(),
});
export type GitlabWidgetsConfig = z.infer<typeof GitlabWidgetsConfigSchema>;

/** Yaml `plugins.gitlab`. Identity key is `user`. Host defaults to gitlab.com. */
export const GitlabPluginConfigSchema = z.strictObject({
  user: z.string().min(1),
  host: HostSchema,
  token_env: TokenEnvSchema.optional(),
  widgets: GitlabWidgetsConfigSchema.optional(),
});
export type GitlabPluginConfig = z.infer<typeof GitlabPluginConfigSchema>;
