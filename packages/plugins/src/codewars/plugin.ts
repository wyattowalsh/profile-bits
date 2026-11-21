import {
  CODEWARS_PACK_DEFAULT_WIDGETS,
  CODEWARS_PLUGIN_ID,
  CODEWARS_WIDGET_IDS,
  CODEWARS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codewars.ts";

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

/** Pack-level union. Honor uses Ring and Stat. Kata uses Rating and List. */
export const CODEWARS_BITS_USED = [
  "Theme",
  "Frame",
  "Row",
  "Text",
  "Ring",
  "Stat",
  "Rating",
  "List",
] as const;

export const codewarsPlugin = {
  id: CODEWARS_PLUGIN_ID,
  title: "Codewars",
  docsPath: "codewars",
  widgets: CODEWARS_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CODEWARS_WIDGET_INTEGRATIONS,
    CODEWARS_WIDGET_IDS,
  ),
  defaults: {
    widgets: [...CODEWARS_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: CODEWARS_BITS_USED,
} as const;
