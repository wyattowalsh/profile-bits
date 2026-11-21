import type { NowPlayingOptions, TopOptions } from "@profile-bits/core";
import { renderCard } from "@profile-bits/renderer";
import { buildNowPlayingCard } from "../../../plugins/src/spotify/widgets/now-playing/render.ts";
import { buildTopCard } from "../../../plugins/src/spotify/widgets/top/render.ts";
import type {
  RenderWidget,
  WidgetRenderRequest,
  WidgetRenderResult,
} from "../engine.ts";
import { mapRenderError } from "../map-render-error.ts";
import { logWorkflowWarning } from "../workflow-log.ts";

export class UnhandledSpotifyWidgetError extends Error {
  override readonly name = "UnhandledSpotifyWidgetError";

  constructor(id: string) {
    super(`spotify render adapter does not handle widget ${id}`);
  }
}

export type SpotifyDumpClient = {
  fetchDump: () => Promise<unknown>;
};

export function createSpotifyRenderWidget(input: {
  client: SpotifyDumpClient;
}): RenderWidget {
  const { client } = input;
  let pending: Promise<unknown> | undefined;
  const load = (): Promise<unknown> => {
    pending ??= client.fetchDump();
    return pending;
  };
  return async (request) => renderSpotifyWidget(load, request);
}

async function renderSpotifyWidget(
  load: () => Promise<unknown>,
  request: WidgetRenderRequest,
): Promise<WidgetRenderResult> {
  const options = spotifyOptions(request);
  try {
    const payload = await load();
    const node =
      request.id === "top"
        ? await buildTopCard({
            payload,
            options,
            theme: request.theme,
          })
        : await buildNowPlayingCard({
            payload,
            theme: request.theme,
          });
    const animated =
      request.inputs.animated ?? (request.config.animated || options.animate);
    const { contents, extension } = await renderCard(
      node,
      request.config.format,
      { animated },
    );
    return {
      id: request.id,
      outcome: "render",
      files: [{ path: `${options.filename}.${extension}`, contents }],
    };
  } catch (error: unknown) {
    const mapped = mapRenderError(error);
    logWorkflowWarning({
      message: `spotify ${request.id} fail_widget`,
      group: `spotify ${request.id}`,
    });
    return { id: request.id, ...mapped };
  }
}

function spotifyOptions(
  request: WidgetRenderRequest,
): NowPlayingOptions | TopOptions {
  if (request.id === "now-playing") {
    return nowPlayingOptions(request);
  }
  if (request.id === "top") {
    return topOptions(request);
  }
  throw new UnhandledSpotifyWidgetError(request.id);
}

function nowPlayingOptions(request: WidgetRenderRequest): NowPlayingOptions {
  const options = request.options;
  if (
    request.id !== "now-playing" ||
    !("filename" in options) ||
    "limit" in options
  ) {
    throw new UnhandledSpotifyWidgetError(request.id);
  }
  return options as NowPlayingOptions;
}

function topOptions(request: WidgetRenderRequest): TopOptions {
  const options = request.options;
  if (request.id !== "top" || !("limit" in options) || "range" in options) {
    throw new UnhandledSpotifyWidgetError(request.id);
  }
  return options as TopOptions;
}
