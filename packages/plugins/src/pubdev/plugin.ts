/**
 * Pack registry for pubdev.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "pubdev". bitsUsed is pack-level. Not yaml.
 */
import {
  PUBDEV_DEFAULT_WIDGET_IDS,
  PUBDEV_PLUGIN_ID,
  PUBDEV_WIDGET_IDS,
  PUBDEV_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/pubdev.ts";

export { PUBDEV_WIDGET_INTEGRATIONS };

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

/** Pack-level union. pub-package uses Stat. pub-score uses Ring. */
export const PUBDEV_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Ring",
] as const;

export const pubdevPlugin = {
  id: PUBDEV_PLUGIN_ID,
  title: "pub.dev",
  docsPath: "pubdev",
  widgets: PUBDEV_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    PUBDEV_WIDGET_INTEGRATIONS,
    PUBDEV_WIDGET_IDS,
  ),
  defaults: {
    widgets: PUBDEV_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: PUBDEV_BITS_USED,
} as const;
