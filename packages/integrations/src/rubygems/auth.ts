/**
 * RubyGems public API. Auth none. Never Authorization.
 */
import { RUBYGEMS_AUTH } from "../../../core/src/catalog/rubygems.ts";

export { RUBYGEMS_AUTH };

/** Auth none: empty or missing tokens do not fail the job. */
export function assertRubygemsActionToken(
  _token: string | undefined | null,
): void {}

/** Auth none never emits Authorization. */
export function rubygemsAuthorizationHeader(
  _token?: string | null,
): Readonly<Record<string, never>> {
  return {};
}

export function rubygemsRequiresAuthorization(): boolean {
  return RUBYGEMS_AUTH !== "none";
}
