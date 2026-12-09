/** Yaml `user` is a GitLab username. `host` is a hostname, not a URL. */

export const GITLAB_USER = /^[A-Za-z0-9_.-]{1,255}$/;

export function normalizeGitlabUser(user: string): string | undefined {
  const trimmed = user.trim();
  if (!GITLAB_USER.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function normalizeGitlabHost(
  host: string | undefined,
): string | undefined {
  const trimmed = (host ?? "gitlab.com")
    .trim()
    .replace(/\.$/, "")
    .toLowerCase();
  if (
    trimmed.length < 1 ||
    trimmed.includes("://") ||
    trimmed.includes("/") ||
    trimmed.includes("@") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes(" ") ||
    trimmed.includes("\\") ||
    trimmed.includes("..")
  ) {
    return undefined;
  }
  return trimmed;
}
