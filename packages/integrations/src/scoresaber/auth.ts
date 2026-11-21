/**
 * ScoreSaber public API. Auth none. Never Authorization.
 */
import { SCORESABER_AUTH } from "../../../core/src/catalog/scoresaber.ts";

export { SCORESABER_AUTH };

/** Auth none: empty / missing tokens do not fail the job. */
export function assertScoresaberActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization — always `{}`, never Authorization: "". */
export function scoresaberAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function scoresaberRequiresAuthorization(): boolean {
  return SCORESABER_AUTH !== "none";
}
