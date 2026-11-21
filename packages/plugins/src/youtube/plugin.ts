/**
 * Pack registry for youtube.
 * docsPath is "youtube". bitsUsed is pack-level. Not yaml.
 */
import {
  YOUTUBE_DEFAULT_WIDGET_IDS,
  YOUTUBE_PLUGIN_ID,
  YOUTUBE_WIDGET_IDS,
  YOUTUBE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/youtube.ts";

export { YOUTUBE_WIDGET_INTEGRATIONS };
export { renderChannelSvg } from "./widgets/youtube-channel/render.js";
export { renderUploadsSvg } from "./widgets/youtube-uploads/render.js";

export function deriveIntegrationUnion(
  widgetIntegrations: Readonly<Record<string, readonly string[]>>,
  widgetIds: readonly string[],
): string[] {
  const union = new Set<string>();
  for (const widgetId of widgetIds) {
    const ids = widgetIntegrations[widgetId];
    if (ids === undefined) {
      throw new Error(
        `Pack widget "${widgetId}" has no integrations list; declare the integrations that widget consumes.`,
      );
    }
    if (ids.length < 1) {
      throw new Error(
        `Pack widget "${widgetId}" must declare at least one integration.`,
      );
    }
    for (const integrationId of ids) {
      union.add(integrationId);
    }
  }
  return [...union].sort();
}

export const YOUTUBE_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "Sparkline",
] as const;

export const youtubePlugin = {
  id: YOUTUBE_PLUGIN_ID,
  title: "YouTube",
  docsPath: "youtube",
  widgets: YOUTUBE_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    YOUTUBE_WIDGET_INTEGRATIONS,
    YOUTUBE_WIDGET_IDS,
  ),
  defaults: {
    widgets: YOUTUBE_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: YOUTUBE_BITS_USED,
} as const;
