import { Buffer } from "node:buffer";
import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
} from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import { createSteamClient } from "../../../integrations/src/steam/client.ts";
import type { WidgetRenderRequest } from "../engine.ts";
import { createSteamRenderWidget, type SteamDumpClient } from "./steam.ts";

const TOKEN = "steam-web-key";
const STEAM_ID = "76561197960287930";
const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

function request(id: "player" | "recent"): WidgetRenderRequest {
  const config = parseConfig({
    yaml: `version: 1
format: svg
plugins:
  steam:
    user: "${STEAM_ID}"
    widgets:
      player: {}
      recent: {}
`,
  });
  const options = config.plugins.steam?.widgets?.[id];
  if (options === undefined) {
    throw new Error(`expected ${id} options`);
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: "ghs_test_token",
    output_action: "none",
    steam_token: TOKEN,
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

describe("createSteamRenderWidget", () => {
  it.each(["player", "recent"] as const)(
    "renders %s with a custom filename and PNG bytes",
    async (id) => {
      const fetchDump = async () => ({
        GetPlayerSummaries: {
          response: { players: [{ personaname: "Octo" }] },
        },
        GetRecentlyPlayedGames: {
          response: { games: [{ name: "Half-Life" }] },
        },
      });
      const render = createSteamRenderWidget({ client: { fetchDump } });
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

  it("uses the steam client with ?key= and never Bearer", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(String(input));
        expect(url.origin).toBe("https://api.steampowered.com");
        expect(url.searchParams.get("key")).toBe(TOKEN);
        const headers = new Headers(init?.headers);
        expect(headers.get("authorization")).toBeNull();
        expect(JSON.stringify(init ?? {})).not.toContain("Bearer");
        if (url.pathname === "/ISteamUser/GetPlayerSummaries/v2/") {
          return new Response(
            JSON.stringify({
              response: {
                players: [
                  {
                    personaname: "Octo",
                    avatarfull: "https://img.example/a.jpg",
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            response: {
              games: [{ name: "Half-Life", appid: 70, playtime_forever: 12 }],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    );
    const render = createSteamRenderWidget({
      client: createSteamClient({ fetch: fetchImpl, token: TOKEN }),
    });

    const player = await render(request("player"));
    const recent = await render(request("recent"));

    expect(player).toMatchObject({
      id: "player",
      outcome: "render",
      files: [{ path: "player.svg" }],
    });
    expect(recent).toMatchObject({
      id: "recent",
      outcome: "render",
      files: [{ path: "recent.svg" }],
    });
    expect(String(player.files?.[0]?.contents)).not.toContain(TOKEN);
    expect(String(recent.files?.[0]?.contents)).not.toContain("Bearer");
    const summaries = fetchImpl.mock.calls.filter((call) =>
      String(call[0]).includes("GetPlayerSummaries"),
    );
    expect(summaries).toHaveLength(1);
  });

  it("fail_widget before fetch when the steam user is blank", async () => {
    const fetchDump = vi.fn<SteamDumpClient["fetchDump"]>();
    const render = createSteamRenderWidget({ client: { fetchDump } });
    const blank = request("player");
    blank.config.plugins.steam = {
      ...blank.config.plugins.steam,
      user: undefined,
      widgets: blank.config.plugins.steam?.widgets,
    };
    blank.inputs.user = undefined;

    await expect(render(blank)).resolves.toEqual({
      id: "player",
      outcome: "fail_widget",
    });
    expect(fetchDump).not.toHaveBeenCalled();
  });
});
