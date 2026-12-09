/**
 * Pack registry for lastfm.
 * docsPath is "lastfm". bitsUsed is pack-level. Not yaml.
 */
import {
  LASTFM_DEFAULT_WIDGET_IDS,
  LASTFM_PLUGIN_ID,
  LASTFM_WIDGET_IDS,
  LASTFM_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/lastfm.ts";

export { renderArtistsSvg } from "./widgets/lastfm-artists/render.js";
export { renderScrobblesSvg } from "./widgets/lastfm-scrobbles/render.js";
export { LASTFM_WIDGET_INTEGRATIONS };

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

export const LASTFM_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "List",
] as const;

export const lastfmPlugin = {
  id: LASTFM_PLUGIN_ID,
  title: "Last.fm",
  docsPath: "lastfm",
  widgets: LASTFM_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    LASTFM_WIDGET_INTEGRATIONS,
    LASTFM_WIDGET_IDS,
  ),
  defaults: {
    widgets: LASTFM_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: LASTFM_BITS_USED,
} as const;
