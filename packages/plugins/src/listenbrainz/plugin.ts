/**
 * Pack registry for listenbrainz.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  LISTENBRAINZ_DEFAULT_WIDGET_IDS,
  LISTENBRAINZ_PLUGIN_ID,
  LISTENBRAINZ_WIDGET_IDS,
  LISTENBRAINZ_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/listenbrainz.ts";

export { LISTENBRAINZ_WIDGET_INTEGRATIONS };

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

export const LISTENBRAINZ_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "List",
] as const;

export const listenbrainzPlugin = {
  id: LISTENBRAINZ_PLUGIN_ID,
  title: "ListenBrainz",
  docsPath: "listenbrainz",
  widgets: LISTENBRAINZ_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    LISTENBRAINZ_WIDGET_INTEGRATIONS,
    LISTENBRAINZ_WIDGET_IDS,
  ),
  defaults: {
    widgets: LISTENBRAINZ_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: LISTENBRAINZ_BITS_USED,
} as const;

export { renderSparkSvg as renderListensSvg } from "./widgets/lb-listens/render.js";
export { renderListSvg as renderTracksSvg } from "./widgets/lb-tracks/render.js";
