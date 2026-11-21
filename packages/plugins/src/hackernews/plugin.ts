/**
 * Pack registry for hackernews.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "hackernews". bitsUsed is pack-level. Not yaml.
 */

export const WIDGET_INTEGRATIONS = {
  "hn-karma": ["hackernews"],
  "hn-stories": ["hackernews"],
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

const widgets = ["hn-karma", "hn-stories"] as const;

const defaultWidgets = ["hn-karma"] as const;

/** Pack-level union. Starts with the six layout bits, then imported bits. */
export const HACKERNEWS_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Quote",
  "List",
] as const;

export const hackernewsPlugin = {
  id: "hackernews",
  title: "Hacker News",
  docsPath: "hackernews",
  widgets,
  integrations: deriveIntegrationUnion(WIDGET_INTEGRATIONS, widgets),
  defaults: {
    widgets: defaultWidgets,
  },
  bitsUsed: HACKERNEWS_BITS_USED,
} as const;
