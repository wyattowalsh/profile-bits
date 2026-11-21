/**
 * Hashnode public GraphQL. Auth none. Never Authorization.
 */
import { HASHNODE_AUTH } from "../../../core/src/catalog/hashnode.ts";

export { HASHNODE_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertHashnodeActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function hashnodeAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function hashnodeRequiresAuthorization(): boolean {
  return HASHNODE_AUTH !== "none";
}
