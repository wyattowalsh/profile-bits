/**
 * Pack registry for lemmy.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  LEMMY_DEFAULT_WIDGET_IDS,
  LEMMY_PLUGIN_ID,
  LEMMY_WIDGET_IDS,
  LEMMY_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/lemmy.ts";

export { LEMMY_WIDGET_INTEGRATIONS };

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

export const LEMMY_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "Timeline",
] as const;

export const lemmyPlugin = {
  id: LEMMY_PLUGIN_ID,
  title: "Lemmy",
  docsPath: "lemmy",
  widgets: LEMMY_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    LEMMY_WIDGET_INTEGRATIONS,
    LEMMY_WIDGET_IDS,
  ),
  defaults: {
    widgets: LEMMY_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: LEMMY_BITS_USED,
} as const;

export { renderProfileSvg as renderProfileSvg } from "./widgets/lemmy-profile/render.js";
export { renderPostsSvg as renderPostsSvg } from "./widgets/lemmy-posts/render.js";
