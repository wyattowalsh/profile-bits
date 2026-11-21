/**
 * Pack registry for rubygems.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "rubygems". bitsUsed is pack-level. Not yaml.
 */
import {
  RUBYGEMS_DEFAULT_WIDGET_IDS,
  RUBYGEMS_PLUGIN_ID,
  RUBYGEMS_WIDGET_IDS,
  RUBYGEMS_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/rubygems.ts";

export { RUBYGEMS_WIDGET_INTEGRATIONS };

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

/** Pack-level union. rubygems-gem uses Stat. rubygems-downloads uses Sparkline. */
export const RUBYGEMS_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const rubygemsPlugin = {
  id: RUBYGEMS_PLUGIN_ID,
  title: "RubyGems",
  docsPath: "rubygems",
  widgets: RUBYGEMS_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    RUBYGEMS_WIDGET_INTEGRATIONS,
    RUBYGEMS_WIDGET_IDS,
  ),
  defaults: {
    widgets: RUBYGEMS_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: RUBYGEMS_BITS_USED,
} as const;
