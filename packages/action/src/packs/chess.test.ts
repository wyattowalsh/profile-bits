import { Buffer } from "node:buffer";
import {
  type ActionInputs,
  ActionInputsSchema,
  type Capabilities,
  parseConfig,
} from "@profile-bits/core";
import { describe, expect, it, vi } from "vitest";
import type { WidgetRenderRequest } from "../engine.ts";
import { createChessRenderWidget } from "./chess.ts";

const PUBLIC_CAPABILITIES: Capabilities = {
  canPrivate: false,
  canContributions: false,
  canGist: false,
};

function request(
  id: "ratings" | "game",
  user: string | undefined,
): WidgetRenderRequest {
  const userLine = user === undefined ? "" : `\n    user: ${user}`;
  const config = parseConfig({
    yaml: `version: 1
format: svg
plugins:
  chess:${userLine}
    widgets:
      ratings: {}
      game: {}
`,
  });
  const options = config.plugins.chess?.widgets?.[id];
  if (options === undefined) {
    throw new Error(`expected ${id} options`);
  }
  const inputs: ActionInputs = ActionInputsSchema.parse({
    github_token: "ghs_test_token",
    output_action: "none",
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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function chessFetch(mode: "ok" | "404" | "429") {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBeNull();
    expect(JSON.stringify(init ?? {})).not.toContain("Bearer");
    if (url === "https://api.chess.com/pub/player/hikaru/stats") {
      return jsonResponse({ chess_blitz: { last: { rating: 1500 } } });
    }
    if (url === "https://api.chess.com/pub/player/hikaru") {
      if (mode === "404") {
        return jsonResponse({ message: "not found" }, 404);
      }
      if (mode === "429") {
        return jsonResponse({ message: "slow" }, 429);
      }
      return jsonResponse({ username: "hikaru" });
    }
    if (url.startsWith("https://api.chess.com/")) {
      return jsonResponse({ archives: [], games: [] }, 404);
    }
    if (url === "https://lichess.org/api/user/hikaru/current-game") {
      return jsonResponse({}, 404);
    }
    if (url.startsWith("https://lichess.org/api/games/user/hikaru")) {
      return new Response("", {
        status: 200,
        headers: { "content-type": "application/x-ndjson" },
      });
    }
    if (url === "https://lichess.org/api/user/hikaru") {
      return jsonResponse({
        username: "hikaru",
        perfs: { blitz: { rating: 1800 } },
      });
    }
    throw new Error(`unexpected ${url}`);
  });
}

function hosts(fetchImpl: ReturnType<typeof chessFetch>): string[] {
  return fetchImpl.mock.calls.map((call) => new URL(String(call[0])).host);
}

describe("createChessRenderWidget", () => {
  it.each(["ratings", "game"] as const)(
    "renders %s with a custom filename and PNG bytes",
    async (id) => {
      const render = createChessRenderWidget({ fetch: chessFetch("ok") });
      const base = request(id, "hikaru");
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

  it("loads chess.com first and does not call lichess on success", async () => {
    const fetchImpl = chessFetch("ok");
    const render = createChessRenderWidget({ fetch: fetchImpl });

    const ratings = await render(request("ratings", "hikaru"));
    const game = await render(request("game", "hikaru"));

    expect(ratings.outcome).toBe("render");
    expect(ratings.files?.[0]?.path).toBe("ratings.svg");
    expect(game.outcome).toBe("render");
    expect(hosts(fetchImpl)).toContain("api.chess.com");
    expect(hosts(fetchImpl)).not.toContain("lichess.org");
    const playerCalls = fetchImpl.mock.calls.filter(
      (call) => String(call[0]) === "https://api.chess.com/pub/player/hikaru",
    );
    expect(playerCalls).toHaveLength(1);
  });

  it("falls back to lichess only when chess.com returns 404", async () => {
    const fetchImpl = chessFetch("404");
    const render = createChessRenderWidget({ fetch: fetchImpl });

    const result = await render(request("ratings", "hikaru"));

    expect(result.outcome).toBe("render");
    expect(hosts(fetchImpl)).toContain("api.chess.com");
    expect(hosts(fetchImpl)).toContain("lichess.org");
  });

  it("does not call lichess when chess.com returns 429", async () => {
    const fetchImpl = chessFetch("429");
    const render = createChessRenderWidget({ fetch: fetchImpl });

    await expect(render(request("ratings", "hikaru"))).rejects.toMatchObject({
      outcome: "fail_after_backoff",
    });
    expect(hosts(fetchImpl)).toEqual(["api.chess.com"]);
  });

  it("fail_widget before fetch when the username is blank", async () => {
    const fetchImpl = chessFetch("ok");
    const render = createChessRenderWidget({ fetch: fetchImpl });

    await expect(render(request("ratings", undefined))).resolves.toEqual({
      id: "ratings",
      outcome: "fail_widget",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
