/**
 * Pack registry for exercism.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "exercism". bitsUsed is pack-level. Not yaml.
 */
import {
  EXERCISM_DEFAULT_WIDGET_IDS,
  EXERCISM_PLUGIN_ID,
  EXERCISM_WIDGET_IDS,
  EXERCISM_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/exercism.ts";

export { EXERCISM_WIDGET_INTEGRATIONS };
export { renderExercismProfileSvg } from "./widgets/exercism-profile/render.js";
export { renderExercismTracksSvg } from "./widgets/exercism-tracks/render.js";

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

/** Pack-level union. Profile uses Ring. Tracks uses List. */
export const EXERCISM_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Ring",
  "List",
] as const;

export const exercismPlugin = {
  id: EXERCISM_PLUGIN_ID,
  title: "Exercism",
  docsPath: "exercism",
  widgets: EXERCISM_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    EXERCISM_WIDGET_INTEGRATIONS,
    EXERCISM_WIDGET_IDS,
  ),
  defaults: {
    widgets: EXERCISM_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: EXERCISM_BITS_USED,
} as const;
