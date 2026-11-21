import { isMissingToken } from "@profile-bits/core";

/**
 * `token_env` is an environment variable name (http pattern), not a token
 * value. Json and chips stay on the existing http render adapter.
 * This module does not construct a client.
 */
export function tokenFromActionOrEnv(
  actionToken: string | undefined,
  tokenEnv: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  if (!isMissingToken(actionToken)) {
    return actionToken;
  }
  const name = tokenEnv?.trim() ?? "";
  if (name === "" || name.toUpperCase().startsWith("INPUT_")) {
    return undefined;
  }
  const value = env[name];
  return typeof value === "string" ? value : undefined;
}
