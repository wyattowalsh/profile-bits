import type { ActionInputs, Config } from "@profile-bits/core";
import {
  decideSpotifyToken,
  SPOTIFY_CLIENT_ID_ENV,
  SPOTIFY_CLIENT_SECRET_ENV,
} from "../../integrations/src/spotify/auth.ts";
import { isSteamTokenMissing } from "../../integrations/src/steam/auth.ts";
import { tokenFromActionOrEnv } from "./packs/http.ts";

type SpotifyCredentials = {
  token: string;
  clientId: string;
  clientSecret: string;
};

export type ProviderCredentials = {
  spotify?: SpotifyCredentials;
  steam?: string;
};

/** Resolve the ready credentials shared by client construction and preflight. */
export function resolveProviderCredentials(
  inputs: ActionInputs,
  plugins: Config["plugins"],
  env: NodeJS.ProcessEnv = process.env,
): ProviderCredentials {
  const credentials: ProviderCredentials = {};
  if (plugins.spotify !== undefined) {
    const spotify = {
      token:
        tokenFromActionOrEnv(
          inputs.spotify_token,
          plugins.spotify.token_env,
          env,
        )?.trim() ?? "",
      clientId: env[SPOTIFY_CLIENT_ID_ENV]?.trim() ?? "",
      clientSecret: env[SPOTIFY_CLIENT_SECRET_ENV]?.trim() ?? "",
    };
    if (decideSpotifyToken({ ...spotify, packEnabled: true }) === "render") {
      credentials.spotify = spotify;
    }
  }
  if (plugins.steam !== undefined) {
    const steam = tokenFromActionOrEnv(
      inputs.steam_token,
      plugins.steam.token_env,
      env,
    )?.trim();
    if (steam !== undefined && !isSteamTokenMissing(steam)) {
      credentials.steam = steam;
    }
  }
  return credentials;
}
