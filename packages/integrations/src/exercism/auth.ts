/**
 * Exercism public API. Auth none. Never Authorization.
 */
import { EXERCISM_AUTH } from "../../../core/src/catalog/exercism.ts";

export { EXERCISM_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertExercismActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function exercismAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function exercismRequiresAuthorization(): boolean {
  return EXERCISM_AUTH !== "none";
}
