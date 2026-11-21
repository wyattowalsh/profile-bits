/**
 * Pack registry for semanticscholar.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "semanticscholar". bitsUsed is pack-level. Not yaml.
 */
import {
  SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS,
  SEMANTICSCHOLAR_PLUGIN_ID,
  SEMANTICSCHOLAR_WIDGET_IDS,
  SEMANTICSCHOLAR_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/semanticscholar.ts";

export { renderS2AuthorSvg } from "./widgets/s2-author/render.js";
export { renderS2PapersSvg } from "./widgets/s2-papers/render.js";
export { SEMANTICSCHOLAR_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Author uses Table. Papers uses Delta. */
export const SEMANTICSCHOLAR_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Table",
  "Delta",
] as const;

export const semanticscholarPlugin = {
  id: SEMANTICSCHOLAR_PLUGIN_ID,
  title: "Semantic Scholar",
  docsPath: "semanticscholar",
  widgets: SEMANTICSCHOLAR_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    SEMANTICSCHOLAR_WIDGET_INTEGRATIONS,
    SEMANTICSCHOLAR_WIDGET_IDS,
  ),
  defaults: {
    widgets: SEMANTICSCHOLAR_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: SEMANTICSCHOLAR_BITS_USED,
} as const;
