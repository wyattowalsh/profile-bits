/**
 * Pack registry for strava.
 * docsPath is "strava". bitsUsed is pack-level. Not yaml.
 */
import {
  STRAVA_DEFAULT_WIDGET_IDS,
  STRAVA_PLUGIN_ID,
  STRAVA_WIDGET_IDS,
  STRAVA_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/strava.ts";

export { STRAVA_WIDGET_INTEGRATIONS };
export { renderActivitiesSvg } from "./widgets/strava-activities/render.js";
export { renderTotalsSvg } from "./widgets/strava-totals/render.js";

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

export const STRAVA_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "Stat",
] as const;

export const stravaPlugin = {
  id: STRAVA_PLUGIN_ID,
  title: "Strava",
  docsPath: "strava",
  widgets: STRAVA_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    STRAVA_WIDGET_INTEGRATIONS,
    STRAVA_WIDGET_IDS,
  ),
  defaults: {
    widgets: STRAVA_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: STRAVA_BITS_USED,
} as const;
