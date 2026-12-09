import type { ActionClients } from "./clients.ts";
import { EngineError, type RenderWidget } from "./engine.ts";
import { createChessRenderWidget } from "./packs/chess.ts";
import { createLeetcodeRenderWidget } from "./packs/leetcode.ts";
import {
  createCatalogRenderWidget,
  isCatalogWidget,
} from "./packs/register.ts";
import { createSpotifyRenderWidget } from "./packs/spotify.ts";
import { createSteamRenderWidget } from "./packs/steam.ts";
import { createActionCardMedia } from "./prepare-media.ts";
import { createGithubRenderWidget, renderGithubDemo } from "./render-github.ts";
import { createWakatimeRenderWidget } from "./render-wakatime.ts";

const GITHUB_RENDER_NOT_INJECTED =
  "renderWidget is not injected (engine fetch/render is a port; no GitHub HTTP)";

export class UnhandledActionWidgetError extends Error {
  override readonly name = "UnhandledActionWidgetError";

  constructor(id: string) {
    super(`action render dispatcher does not handle widget ${id}`);
  }
}

/** Switch coding vs github. Unknown id throws UnhandledActionWidgetError. */
export function createRenderWidget(adapters: {
  coding?: RenderWidget;
  github?: RenderWidget;
}): RenderWidget {
  return (request) => {
    switch (request.id) {
      case "coding":
      case "editors":
      case "projects":
      case "os":
      case "langs": {
        const coding = adapters.coding;
        if (coding === undefined) {
          throw new EngineError(
            "coding render adapter is not injected",
            "fail_run",
          );
        }
        return coding(request);
      }
      case "demo":
      case "stats":
      case "languages":
      case "repo":
      case "top-repos":
      case "contributions": {
        const github = adapters.github;
        if (github === undefined) {
          throw new EngineError(GITHUB_RENDER_NOT_INJECTED, "fail_run");
        }
        return github(request);
      }
      default:
        throw new UnhandledActionWidgetError(request.id);
    }
  };
}

/** Convenience: build adapters from ActionClients (one client per run). */
export function createRenderWidgetFromClients(
  clients: ActionClients,
  liveMedia = false,
): RenderWidget {
  const catalog = createCatalogRenderWidget();
  const core = createRenderWidget({
    coding:
      clients.wakatime === undefined
        ? undefined
        : createWakatimeRenderWidget({ client: clients.wakatime }),
    github:
      clients.github === undefined
        ? undefined
        : createGithubRenderWidget({
            client: clients.github,
            prepareMedia: liveMedia
              ? createActionCardMedia("github")
              : undefined,
          }),
  });
  const spotify =
    clients.spotify === undefined
      ? undefined
      : createSpotifyRenderWidget({ client: clients.spotify });
  const leetcode =
    clients.leetcode === undefined
      ? undefined
      : createLeetcodeRenderWidget({ client: clients.leetcode });
  const steam =
    clients.steam === undefined
      ? undefined
      : createSteamRenderWidget({
          client: clients.steam,
          prepareMedia: liveMedia ? createActionCardMedia("steam") : undefined,
        });
  const chess = createChessRenderWidget();
  return (request) => {
    if (isCatalogWidget(request.id)) {
      return catalog(request);
    }
    switch (request.id) {
      case "demo":
        return renderGithubDemo(request);
      case "now-playing":
      case "top": {
        if (spotify === undefined) {
          throw new EngineError(
            "spotify render adapter is not injected",
            "fail_run",
          );
        }
        return spotify(request);
      }
      case "solved":
      case "heatmap": {
        if (leetcode === undefined) {
          throw new EngineError(
            "leetcode render adapter is not injected",
            "fail_run",
          );
        }
        return leetcode(request);
      }
      case "player":
      case "recent": {
        if (steam === undefined) {
          throw new EngineError(
            "steam render adapter is not injected",
            "fail_run",
          );
        }
        return steam(request);
      }
      case "ratings":
      case "game":
        return chess(request);
      default:
        return core(request);
    }
  };
}
