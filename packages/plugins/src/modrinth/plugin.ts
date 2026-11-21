/**
 * Pack registry for modrinth.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "modrinth". bitsUsed is pack-level. Not yaml.
 */
import {
  MODRINTH_DEFAULT_WIDGET_IDS,
  MODRINTH_PLUGIN_ID,
  MODRINTH_WIDGET_IDS,
  MODRINTH_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/modrinth.ts";

export { MODRINTH_WIDGET_INTEGRATIONS };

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

/** Pack-level union. modrinth-project uses Stat. modrinth-versions uses List. */
export const MODRINTH_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "List",
] as const;

export const modrinthPlugin = {
  id: MODRINTH_PLUGIN_ID,
  title: "Modrinth",
  docsPath: "modrinth",
  widgets: MODRINTH_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    MODRINTH_WIDGET_INTEGRATIONS,
    MODRINTH_WIDGET_IDS,
  ),
  defaults: {
    widgets: MODRINTH_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: MODRINTH_BITS_USED,
} as const;
