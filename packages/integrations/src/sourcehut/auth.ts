/**
 * SourceHut public GraphQL. Auth none. Never Authorization.
 */
import { SOURCEHUT_AUTH } from "../../../core/src/catalog/sourcehut.ts";

export { SOURCEHUT_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertSourcehutActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function sourcehutAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function sourcehutRequiresAuthorization(): boolean {
  return SOURCEHUT_AUTH !== "none";
}
