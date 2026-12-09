/**
 * Pack registry for openalex.
 * docsPath is "openalex". bitsUsed is pack-level. Not yaml.
 */
import {
  OPENALEX_DEFAULT_WIDGET_IDS,
  OPENALEX_PLUGIN_ID,
  OPENALEX_WIDGET_IDS,
  OPENALEX_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/openalex.ts";

export { renderCitationsSvg } from "./widgets/openalex-citations/render.js";
export { renderWorksSvg } from "./widgets/openalex-works/render.js";
export { OPENALEX_WIDGET_INTEGRATIONS };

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

export const OPENALEX_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Table",
  "Delta",
] as const;

export const openalexPlugin = {
  id: OPENALEX_PLUGIN_ID,
  title: "OpenAlex",
  docsPath: "openalex",
  widgets: OPENALEX_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    OPENALEX_WIDGET_INTEGRATIONS,
    OPENALEX_WIDGET_IDS,
  ),
  defaults: {
    widgets: OPENALEX_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: OPENALEX_BITS_USED,
} as const;
