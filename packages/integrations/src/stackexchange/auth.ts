/**
 * Stack Exchange API. Auth required. Query parameter is key.
 * Site is always stackoverflow. Missing token is fail_job before any request.
 */
import { STACKEXCHANGE_AUTH } from "../../../core/src/catalog/stackexchange.ts";
import {
  assertQueryKeyActionToken,
  decideQueryKeyToken,
} from "../query-key/index.js";

export { STACKEXCHANGE_AUTH };

export function assertStackexchangeActionToken(
  token: string | undefined | null,
): void {
  const decision = decideQueryKeyToken({ token, packEnabled: true });
  if (decision === "fail_job") {
    assertQueryKeyActionToken(token);
  }
}

/** Query-key never emits Authorization. */
export function stackexchangeAuthorizationHeader(
  token: string | undefined | null,
): Readonly<Record<string, string>> {
  assertStackexchangeActionToken(token);
  return {};
}

export function stackexchangeRequiresAuthorization(): boolean {
  return true;
}
