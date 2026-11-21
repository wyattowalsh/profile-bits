/**
 * Pack registry for cran.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "cran". bitsUsed is pack-level. Not yaml.
 */
import {
  CRAN_DEFAULT_WIDGET_IDS,
  CRAN_PLUGIN_ID,
  CRAN_WIDGET_IDS,
  CRAN_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/cran.ts";

export { CRAN_WIDGET_INTEGRATIONS };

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

/** Pack-level union. cran-package uses Stat. cran-downloads uses Sparkline. */
export const CRAN_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const cranPlugin = {
  id: CRAN_PLUGIN_ID,
  title: "CRAN",
  docsPath: "cran",
  widgets: CRAN_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CRAN_WIDGET_INTEGRATIONS,
    CRAN_WIDGET_IDS,
  ),
  defaults: {
    widgets: CRAN_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: CRAN_BITS_USED,
} as const;
