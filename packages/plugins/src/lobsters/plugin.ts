import {
  LOBSTERS_PACK_DEFAULT_WIDGETS,
  LOBSTERS_PLUGIN_ID,
  LOBSTERS_WIDGET_IDS,
  LOBSTERS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/lobsters.ts";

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

/** Pack-level union. Karma uses Stat. Stories uses Quote and List. */
export const LOBSTERS_BITS_USED = [
  "Theme",
  "Frame",
  "Row",
  "Text",
  "Stat",
  "Quote",
  "List",
] as const;

export const lobstersPlugin = {
  id: LOBSTERS_PLUGIN_ID,
  title: "Lobsters",
  docsPath: "lobsters",
  widgets: LOBSTERS_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    LOBSTERS_WIDGET_INTEGRATIONS,
    LOBSTERS_WIDGET_IDS,
  ),
  defaults: {
    widgets: [...LOBSTERS_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: LOBSTERS_BITS_USED,
} as const;
