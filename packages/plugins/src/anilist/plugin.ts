/**
 * Pack registry for anilist.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  ANILIST_DEFAULT_WIDGET_IDS,
  ANILIST_PLUGIN_ID,
  ANILIST_WIDGET_IDS,
  ANILIST_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/anilist.ts";

export { ANILIST_WIDGET_INTEGRATIONS };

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

export const ANILIST_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Pie",
  "Calendar",
] as const;

export const anilistPlugin = {
  id: ANILIST_PLUGIN_ID,
  title: "AniList",
  docsPath: "anilist",
  widgets: ANILIST_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    ANILIST_WIDGET_INTEGRATIONS,
    ANILIST_WIDGET_IDS,
  ),
  defaults: {
    widgets: ANILIST_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: ANILIST_BITS_USED,
} as const;

export { renderCalendarSvg as renderActivitySvg } from "./widgets/anilist-activity/render.js";
export { renderPieSvg as renderOverviewSvg } from "./widgets/anilist-overview/render.js";
