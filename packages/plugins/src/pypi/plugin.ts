import {
  PYPI_PACK_DEFAULT_WIDGETS,
  PYPI_PLUGIN_ID,
  PYPI_WIDGET_IDS,
  PYPI_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/pypi.ts";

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

/** Pack-level union. Downloads uses Sparkline. Project uses Stat. */
export const PYPI_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "Stat",
] as const;

export const pypiPlugin = {
  id: PYPI_PLUGIN_ID,
  title: "PyPI",
  docsPath: "pypi",
  widgets: PYPI_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    PYPI_WIDGET_INTEGRATIONS,
    PYPI_WIDGET_IDS,
  ),
  defaults: {
    widgets: [...PYPI_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: PYPI_BITS_USED,
} as const;
