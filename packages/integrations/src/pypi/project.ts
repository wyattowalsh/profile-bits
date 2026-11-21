/** Yaml `package` is a PyPI project name, not a fetch URL. */

const PYPI_PROJECT_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const PYPI_PROJECT_MAX = 214;

export function normalizePypiProject(project: string): string | undefined {
  const trimmed = project.trim();
  if (trimmed.length < 1 || trimmed.length > PYPI_PROJECT_MAX) {
    return undefined;
  }
  if (!PYPI_PROJECT_NAME.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}
