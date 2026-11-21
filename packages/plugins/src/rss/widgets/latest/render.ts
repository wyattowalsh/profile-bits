import type { RssClient } from "@profile-bits/integrations";
import {
  fromJsxResult,
  renderSvg,
  type WidgetTheme,
} from "@profile-bits/renderer";
import { createElement } from "react";
import { type LatestReaderSource, latestViewModel } from "./view-model.js";
import { LatestWidget } from "./widget.js";

export type RssLatestClient = RssClient;

export function buildLatestCard(input: {
  items: LatestReaderSource;
  limit: number;
  theme?: WidgetTheme;
  timezone?: string;
}) {
  const view = latestViewModel(input.items, input.limit);
  return fromJsxResult(
    createElement(LatestWidget, {
      ...view,
      ...(input.theme !== undefined ? { theme: input.theme } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    }),
  );
}

export async function renderLatestSvg(
  input: Parameters<typeof buildLatestCard>[0],
): Promise<string> {
  return renderSvg((await buildLatestCard(input)).node);
}

/** Consume a cached rss dump. The widget performs no HTTP. */
export async function renderLatestFromClient(
  client: RssClient,
  input: {
    url: string;
    limit: number;
    theme?: WidgetTheme;
    timezone?: string;
  },
): Promise<string> {
  const dump = await client.fetchFeed(input.url);
  return renderLatestSvg({
    items: dump,
    limit: input.limit,
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
  });
}
