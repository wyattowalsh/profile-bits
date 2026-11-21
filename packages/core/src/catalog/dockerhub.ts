import * as z from "zod";

/**
 * Docker Hub pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * Identity key is `repository` (`namespace/name`).
 * GET https://hub.docker.com/v2/repositories/{namespace}/{name}
 * redirect: "error".
 */

export const DOCKERHUB_PLUGIN_ID = "dockerhub" as const;
export const DOCKERHUB_INTEGRATION_ID = "dockerhub" as const;
export const DOCKERHUB_AUTH = "none" as const;
export const DOCKERHUB_IDENTITY_KEY = "repository" as const;
export const DOCKERHUB_WIDGET_IDS = ["docker-pulls", "docker-repo"] as const;
export const DOCKERHUB_DEFAULT_WIDGET_IDS = ["docker-pulls"] as const;
export const DOCKERHUB_MISSING_TOKEN_OUTCOME = "render" as const;

export const DOCKERHUB_WIDGET_INTEGRATIONS = {
  "docker-pulls": [DOCKERHUB_INTEGRATION_ID],
  "docker-repo": [DOCKERHUB_INTEGRATION_ID],
} as const;

export const DOCKERHUB_ORIGIN = "https://hub.docker.com";
export const DOCKERHUB_REPOSITORIES_PATH = "/v2/repositories";
export const DOCKERHUB_USER_AGENT = "profile-bits";
export const DOCKERHUB_TIMEOUT_MS = 10_000;
export const DOCKERHUB_MAX_BYTES = 1_048_576;
export const DOCKERHUB_REDIRECT = "error" as const;
export const DOCKERHUB_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const DOCKER_PULLS_FILENAME_DEFAULT = "docker-pulls";
export const DOCKER_REPO_FILENAME_DEFAULT = "docker-repo";
export const DOCKERHUB_ANIMATE_DEFAULT = false;

const RepositorySchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9]+(?:[._-][a-z0-9]+)*\/[a-z0-9]+(?:[._-][a-z0-9]+)*$/i,
    "repository must be namespace/name",
  );

export const DockerPullsOptionsSchema = z.strictObject({
  filename: z.string().default(DOCKER_PULLS_FILENAME_DEFAULT),
  animate: z.boolean().default(DOCKERHUB_ANIMATE_DEFAULT),
});
export type DockerPullsOptions = z.infer<typeof DockerPullsOptionsSchema>;

export const DockerRepoOptionsSchema = z.strictObject({
  filename: z.string().default(DOCKER_REPO_FILENAME_DEFAULT),
  animate: z.boolean().default(DOCKERHUB_ANIMATE_DEFAULT),
});
export type DockerRepoOptions = z.infer<typeof DockerRepoOptionsSchema>;

export const DockerhubWidgetsConfigSchema = z.strictObject({
  "docker-pulls": DockerPullsOptionsSchema.optional(),
  "docker-repo": DockerRepoOptionsSchema.optional(),
});
export type DockerhubWidgetsConfig = z.infer<
  typeof DockerhubWidgetsConfigSchema
>;

/** Yaml `plugins.dockerhub`. Identity key is `repository`. */
export const DockerhubPluginConfigSchema = z.strictObject({
  repository: RepositorySchema,
  widgets: DockerhubWidgetsConfigSchema.optional(),
});
export type DockerhubPluginConfig = z.infer<typeof DockerhubPluginConfigSchema>;
