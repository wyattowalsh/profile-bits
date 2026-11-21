/**
 * Pack registry for mastodon.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  MASTODON_DEFAULT_WIDGET_IDS,
  MASTODON_PLUGIN_ID,
  MASTODON_WIDGET_IDS,
  MASTODON_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/mastodon.ts";

export { MASTODON_WIDGET_INTEGRATIONS };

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

export const MASTODON_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "Timeline",
] as const;

export const mastodonPlugin = {
  id: MASTODON_PLUGIN_ID,
  title: "Mastodon",
  docsPath: "mastodon",
  widgets: MASTODON_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    MASTODON_WIDGET_INTEGRATIONS,
    MASTODON_WIDGET_IDS,
  ),
  defaults: {
    widgets: MASTODON_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: MASTODON_BITS_USED,
} as const;

export { renderProfileSvg } from "./widgets/mastodon-profile/render.js";
export { renderPostsSvg } from "./widgets/mastodon-posts/render.js";
