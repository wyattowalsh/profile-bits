/**
 * Docker Hub public API. Auth none. Never Authorization.
 */
import { DOCKERHUB_AUTH } from "../../../core/src/catalog/dockerhub.ts";

export { DOCKERHUB_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertDockerhubActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function dockerhubAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function dockerhubRequiresAuthorization(): boolean {
  return DOCKERHUB_AUTH !== "none";
}
