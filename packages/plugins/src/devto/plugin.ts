/**
 * Pack registry for devto.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "devto". bitsUsed is pack-level. Not yaml.
 * Articles use List. Reactions use Stat.
 */

export const WIDGET_INTEGRATIONS = {
  "devto-articles": ["devto"],
  "devto-reactions": ["devto"],
} as const;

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

const widgets = ["devto-articles", "devto-reactions"] as const;

const defaultWidgets = ["devto-articles"] as const;

/** Pack-level union. Starts with the six layout bits, then imported bits. */
export const DEVTO_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "List",
] as const;

export const devtoPlugin = {
  id: "devto",
  title: "Dev.to",
  docsPath: "devto",
  widgets,
  integrations: deriveIntegrationUnion(WIDGET_INTEGRATIONS, widgets),
  defaults: {
    widgets: defaultWidgets,
  },
  bitsUsed: DEVTO_BITS_USED,
} as const;
