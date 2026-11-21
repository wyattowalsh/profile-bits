/**
 * NuGet public API. Auth none. Never Authorization.
 */
import { NUGET_AUTH } from "../../../core/src/catalog/nuget.ts";

export { NUGET_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertNugetActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function nugetAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function nugetRequiresAuthorization(): boolean {
  return NUGET_AUTH !== "none";
}
