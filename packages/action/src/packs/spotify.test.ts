import { Buffer } from "node:buffer";
import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
} from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import type { WidgetRenderRequest } from "../engine.ts";
import {
  createSpotifyRenderWidget,
  type SpotifyDumpClient,
  UnhandledSpotifyWidgetError,
} from "./spotify.ts";

const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

const SPOTIFY_YAML = `version: 1
format: svg
plugins:
  spotify:
    widgets:
      now-playing: {}
      top: {}
`;

function request(id: "now-playing" | "top"): WidgetRenderRequest {
  const config = parseConfig({ yaml: SPOTIFY_YAML });
  const options = config.plugins.spotify?.widgets?.[id];
  if (options === undefined) {
    throw new Error(`expected ${id} options`);
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: "ghs_test_token",
    output_action: "none",
    spotify_token: "refresh-token",
  });
  return {
    id,
    options,
    config,
    inputs,
    capabilities: PUBLIC_CAPABILITIES,
    theme: "dark",
  };
}

describe("createSpotifyRenderWidget", () => {
  it.each(["now-playing", "top"] as const)(
    "renders %s with a custom filename and PNG bytes",
    async (id) => {
      const track = { name: "Alpha", artists: [{ name: "Fixture Artist" }] };
      const fetchDump = async () => ({
        currently_playing: { is_playing: true, item: track },
        recently_played: { items: [] },
        top_tracks: { items: [track] },
      });
      const render = createSpotifyRenderWidget({ client: { fetchDump } });
      const base = request(id);
      const filename = `${id}-card`;

      const result = await render({
        ...base,
        config: { ...base.config, format: "png" },
        options: { ...base.options, filename },
      });

      expect(result.outcome).toBe("render");
      expect(result.files).toHaveLength(1);
      const file = result.files?.[0];
      expect(file?.path).toBe(`${filename}.png`);
      if (!(file?.contents instanceof Uint8Array)) {
        throw new Error("expected raster bytes");
      }
      const bytes = Buffer.from(file.contents);
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16)).toBe(480);
      expect(bytes.readUInt32BE(20)).toBe(160);
    },
  );

  it("fetches one dump for now-playing and top", async () => {
    const fetchDump = vi.fn<SpotifyDumpClient["fetchDump"]>(async () => ({
      currently_playing: null,
      recently_played: { items: [] },
      top_tracks: { items: [] },
    }));
    const render = createSpotifyRenderWidget({ client: { fetchDump } });

    const nowPlaying = await render(request("now-playing"));
    const top = await render(request("top"));

    expect(fetchDump).toHaveBeenCalledOnce();
    expect(nowPlaying).toMatchObject({
      id: "now-playing",
      outcome: "render",
      files: [{ path: "now-playing.svg" }],
    });
    expect(top).toMatchObject({
      id: "top",
      outcome: "render",
      files: [{ path: "top.svg" }],
    });
    expect(String(nowPlaying.files?.[0]?.contents)).toMatch(/width="480"/);
    expect(String(top.files?.[0]?.contents)).not.toContain("refresh-token");
  });

  it("maps a fail_widget dump error without a second fetch", async () => {
    const error = Object.assign(new Error("spotify missing track"), {
      outcome: "fail_widget" as const,
    });
    const fetchDump = vi.fn<SpotifyDumpClient["fetchDump"]>(async () => {
      throw error;
    });
    const render = createSpotifyRenderWidget({ client: { fetchDump } });

    await expect(render(request("now-playing"))).resolves.toEqual({
      id: "now-playing",
      outcome: "fail_widget",
    });
    await expect(render(request("top"))).resolves.toEqual({
      id: "top",
      outcome: "fail_widget",
    });
    expect(fetchDump).toHaveBeenCalledOnce();
  });

  it("throws for a widget this pack does not own", async () => {
    const render = createSpotifyRenderWidget({
      client: { fetchDump: vi.fn() },
    });
    await expect(
      render({ ...request("top"), id: "solved" }),
    ).rejects.toBeInstanceOf(UnhandledSpotifyWidgetError);
  });
});
