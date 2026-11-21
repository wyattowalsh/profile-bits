/**
 * Strava API. Auth required oauth-refresh.
 * Missing token, client id, or client secret is fail_job before any request.
 */
import { isMissingToken } from "@profile-bits/core";
import { STRAVA_AUTH } from "../../../core/src/catalog/strava.ts";

export { STRAVA_AUTH };

export const STRAVA_CLIENT_ID_ENV = "STRAVA_CLIENT_ID";
export const STRAVA_CLIENT_SECRET_ENV = "STRAVA_CLIENT_SECRET";

export function readStravaClientId(
  explicit?: string | null,
): string | undefined {
  if (!isMissingToken(explicit)) {
    return explicit?.trim();
  }
  const fromEnv = process.env[STRAVA_CLIENT_ID_ENV];
  return isMissingToken(fromEnv) ? undefined : fromEnv?.trim();
}

export function readStravaClientSecret(
  explicit?: string | null,
): string | undefined {
  if (!isMissingToken(explicit)) {
    return explicit?.trim();
  }
  const fromEnv = process.env[STRAVA_CLIENT_SECRET_ENV];
  return isMissingToken(fromEnv) ? undefined : fromEnv?.trim();
}

/** Fail closed before fetch. The message names fail_job and omits secret values. */
export function assertStravaCredentials(input: {
  token?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
}): void {
  if (isMissingToken(input.token)) {
    throw new Error("strava: missing token — fail_job");
  }
  if (isMissingToken(input.clientId)) {
    throw new Error("strava: missing client id — fail_job");
  }
  if (isMissingToken(input.clientSecret)) {
    throw new Error("strava: missing client secret — fail_job");
  }
}

/** Resource Authorization is the access token, never the refresh token. */
export function stravaAccessAuthorization(
  accessToken: string,
): Readonly<Record<string, string>> {
  return { Authorization: `Bearer ${accessToken}` };
}
