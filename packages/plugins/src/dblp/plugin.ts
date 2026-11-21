/**
 * Pack registry for dblp.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "dblp". bitsUsed is pack-level. Not yaml.
 */
import {
  DBLP_DEFAULT_WIDGET_IDS,
  DBLP_PLUGIN_ID,
  DBLP_WIDGET_IDS,
  DBLP_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/dblp.ts";

export { renderDblpAuthorSvg } from "./widgets/dblp-author/render.js";
export { renderDblpPubsSvg } from "./widgets/dblp-pubs/render.js";
export { DBLP_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Author uses Table. Publications uses List. */
export const DBLP_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Table",
  "List",
] as const;

export const dblpPlugin = {
  id: DBLP_PLUGIN_ID,
  title: "DBLP",
  docsPath: "dblp",
  widgets: DBLP_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    DBLP_WIDGET_INTEGRATIONS,
    DBLP_WIDGET_IDS,
  ),
  defaults: {
    widgets: DBLP_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: DBLP_BITS_USED,
} as const;
