/**
 * Pack registry for nuget.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "nuget". bitsUsed is pack-level. Not yaml.
 */
import {
  NUGET_DEFAULT_WIDGET_IDS,
  NUGET_PLUGIN_ID,
  NUGET_WIDGET_IDS,
  NUGET_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/nuget.ts";

export { NUGET_WIDGET_INTEGRATIONS };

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

/** Pack-level union. nuget-package uses Stat. nuget-downloads uses Sparkline. */
export const NUGET_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const nugetPlugin = {
  id: NUGET_PLUGIN_ID,
  title: "NuGet",
  docsPath: "nuget",
  widgets: NUGET_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    NUGET_WIDGET_INTEGRATIONS,
    NUGET_WIDGET_IDS,
  ),
  defaults: {
    widgets: NUGET_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: NUGET_BITS_USED,
} as const;
