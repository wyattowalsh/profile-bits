/**
 * Pack registry for packagist.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "packagist". bitsUsed is pack-level. Not yaml.
 */
import {
  PACKAGIST_DEFAULT_WIDGET_IDS,
  PACKAGIST_PLUGIN_ID,
  PACKAGIST_WIDGET_IDS,
  PACKAGIST_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/packagist.ts";

export { PACKAGIST_WIDGET_INTEGRATIONS };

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

/** Pack-level union. packagist-package uses Stat. packagist-downloads uses Sparkline. */
export const PACKAGIST_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const packagistPlugin = {
  id: PACKAGIST_PLUGIN_ID,
  title: "Packagist",
  docsPath: "packagist",
  widgets: PACKAGIST_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    PACKAGIST_WIDGET_INTEGRATIONS,
    PACKAGIST_WIDGET_IDS,
  ),
  defaults: {
    widgets: PACKAGIST_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: PACKAGIST_BITS_USED,
} as const;
