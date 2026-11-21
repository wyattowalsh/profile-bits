/**
 * Pack registry for bluesky.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "bluesky". bitsUsed is pack-level. Not yaml.
 */

export const WIDGET_INTEGRATIONS = {
  "bsky-profile": ["bluesky"],
  "bsky-posts": ["bluesky"],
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

const widgets = ["bsky-profile", "bsky-posts"] as const;

const defaultWidgets = ["bsky-profile"] as const;

/** Pack-level union. Starts with the six layout bits, then imported bits. */
export const BLUESKY_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "Timeline",
  "Stat",
  "List",
] as const;

export const blueskyPlugin = {
  id: "bluesky",
  title: "Bluesky",
  docsPath: "bluesky",
  widgets,
  integrations: deriveIntegrationUnion(WIDGET_INTEGRATIONS, widgets),
  defaults: {
    widgets: defaultWidgets,
  },
  bitsUsed: BLUESKY_BITS_USED,
} as const;
