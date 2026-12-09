import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ACTION_CONFIG_PATH_DEFAULT } from "@profile-bits/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSpotifyDumpFixture } from "../../integrations/src/spotify/loadFixture.ts";
import { runMain } from "./main.ts";

const THIN_INPUTS = {
  github_token: "ghs_test_value",
  output_action: "none",
};

describe("runMain injected workspace and provider credentials", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await Promise.all(
      tempDirs
        .splice(0)
        .map((path) => rm(path, { recursive: true, force: true })),
    );
  });

  async function workspace(yaml: string): Promise<string> {
    const cwd = await mkdtemp(join(tmpdir(), "profile-bits-context-"));
    tempDirs.push(cwd);
    const config = join(cwd, ACTION_CONFIG_PATH_DEFAULT);
    await mkdir(dirname(config));
    await writeFile(config, yaml);
    return cwd;
  }

  it("uses explicit cwd for config and output, with injected provider credentials shared through preflight", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Unexpected network call");
      }),
    );
    vi.stubEnv("SPOTIFY_CLIENT_ID", "ambient-id");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "ambient-client-secret");
    vi.stubEnv("PROFILE_TEST_REFRESH", "ambient-refresh-token");
    vi.stubEnv("PROFILE_TEST_STEAM", "ambient-steam-key");
    const cwd = await workspace(`version: 1
format: svg
plugins:
  spotify:
    token_env: PROFILE_TEST_REFRESH
  steam:
    token_env: PROFILE_TEST_STEAM
    user: "76561197960287930"
`);
    const elsewhere = await workspace("not the selected config");
    const createSpotifyClient = vi.fn(() => ({
      fetchDump: async () => loadSpotifyDumpFixture(),
    }));
    const createSteamClient = vi.fn(() => ({
      fetchDump: async () => ({
        GetPlayerSummaries: {
          response: {
            players: [{ steamid: "76561197960287930", personaname: "Octo" }],
          },
        },
        GetRecentlyPlayedGames: { response: {} },
      }),
    }));

    const result = await runMain({
      inputs: { ...THIN_INPUTS, steam_token: " explicit-steam-key " },
      env: {
        GITHUB_WORKSPACE: elsewhere,
        SPOTIFY_CLIENT_ID: " injected-id ",
        SPOTIFY_CLIENT_SECRET: " injected-client-secret ",
        PROFILE_TEST_REFRESH: " injected-refresh-token ",
        PROFILE_TEST_STEAM: "fallback-steam-key",
      },
      cwd,
      clientFactories: { createSpotifyClient, createSteamClient },
    });

    expect(createSpotifyClient).toHaveBeenCalledExactlyOnceWith({
      token: "injected-refresh-token",
      clientId: "injected-id",
      clientSecret: "injected-client-secret",
      logger: expect.any(Function),
    });
    expect(createSteamClient).toHaveBeenCalledExactlyOnceWith({
      token: "explicit-steam-key",
    });
    expect(result.files).toEqual([
      "profile-bits/now-playing.svg",
      "profile-bits/player.svg",
    ]);
    for (const file of result.files) {
      expect(await readFile(join(cwd, file), "utf8")).toMatch(/<svg\b/);
    }
  });

  it("refuses an enabled Spotify pack when the injected environment is empty, even if process credentials exist", async () => {
    vi.stubEnv("SPOTIFY_CLIENT_ID", "ambient-id");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "ambient-client-secret");
    const cwd = await workspace("version: 1\nplugins:\n  spotify: {}\n");
    const createSpotifyClient = vi.fn();

    await expect(
      runMain({
        inputs: { ...THIN_INPUTS, spotify_token: "explicit-refresh-token" },
        env: { GITHUB_WORKSPACE: cwd },
        clientFactories: { createSpotifyClient },
      }),
    ).rejects.toMatchObject({
      decision: "fail_job",
      message: expect.stringContaining("spotify credentials are missing"),
    });
    expect(createSpotifyClient).not.toHaveBeenCalled();
  });
});
