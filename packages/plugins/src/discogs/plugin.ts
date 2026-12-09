/**
 * Pack registry for discogs.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "discogs". bitsUsed is pack-level. Not yaml.
 */
import {
  DISCOGS_DEFAULT_WIDGET_IDS,
  DISCOGS_PLUGIN_ID,
  DISCOGS_WIDGET_IDS,
  DISCOGS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/discogs.ts";

export { renderDiscogsCollectionSvg } from "./widgets/discogs-collection/render.js";
export { renderDiscogsProfileSvg } from "./widgets/discogs-profile/render.js";
export { DISCOGS_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Profile uses Image. Collection uses List. */
export const DISCOGS_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "List",
] as const;

export const discogsPlugin = {
  id: DISCOGS_PLUGIN_ID,
  title: "Discogs",
  docsPath: "discogs",
  widgets: DISCOGS_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    DISCOGS_WIDGET_INTEGRATIONS,
    DISCOGS_WIDGET_IDS,
  ),
  defaults: {
    widgets: DISCOGS_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: DISCOGS_BITS_USED,
} as const;
