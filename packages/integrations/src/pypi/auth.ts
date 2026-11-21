/**
 * PyPI and pypistats are public. Auth none. Never Authorization.
 */
import { PYPI_AUTH } from "../../../core/src/catalog/pypi.ts";

export { PYPI_AUTH };

export function pypiAuthorizationHeader(): Readonly<Record<string, never>> {
  return {};
}

export function pypiRequiresAuthorization(): boolean {
  return PYPI_AUTH !== "none";
}
