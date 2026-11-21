/**
 * Modrinth public API. Auth none. Never Authorization.
 */
import { MODRINTH_AUTH } from "../../../core/src/catalog/modrinth.ts";

export { MODRINTH_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertModrinthActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function modrinthAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function modrinthRequiresAuthorization(): boolean {
  return MODRINTH_AUTH !== "none";
}
