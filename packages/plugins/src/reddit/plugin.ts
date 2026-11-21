import {
  REDDIT_PACK_DEFAULT_WIDGETS,
  REDDIT_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/reddit.ts";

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

const widgets = ["reddit-karma", "reddit-posts"] as const;

/** Pack-level union. author-widget adds Stat and List. Not yaml. */
export const REDDIT_BITS_USED = [
  "Theme",
  "Frame",
  "Row",
  "Text",
  "Stat",
  "List",
] as const;

export const redditPlugin = {
  id: "reddit",
  title: "Reddit",
  docsPath: "reddit",
  widgets,
  integrations: deriveIntegrationUnion(REDDIT_WIDGET_INTEGRATIONS, widgets),
  defaults: {
    widgets: [...REDDIT_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: REDDIT_BITS_USED,
} as const satisfies {
  id: "reddit";
  title: string;
  docsPath: "reddit";
  widgets: typeof widgets;
  integrations: readonly string[];
  defaults: { widgets: readonly string[] };
  bitsUsed: typeof REDDIT_BITS_USED;
};
