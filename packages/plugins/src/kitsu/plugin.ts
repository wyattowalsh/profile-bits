/**
 * Pack registry for kitsu.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "kitsu". bitsUsed is pack-level. Not yaml.
 */
import {
  KITSU_DEFAULT_WIDGET_IDS,
  KITSU_PLUGIN_ID,
  KITSU_WIDGET_IDS,
  KITSU_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/kitsu.ts";

export { renderKitsuLibrarySvg } from "./widgets/kitsu-library/render.js";
export { renderKitsuUserSvg } from "./widgets/kitsu-user/render.js";
export { KITSU_WIDGET_INTEGRATIONS };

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

/** Pack-level union. User uses Stat. Library uses Pie. */
export const KITSU_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Pie",
] as const;

export const kitsuPlugin = {
  id: KITSU_PLUGIN_ID,
  title: "Kitsu",
  docsPath: "kitsu",
  widgets: KITSU_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    KITSU_WIDGET_INTEGRATIONS,
    KITSU_WIDGET_IDS,
  ),
  defaults: {
    widgets: KITSU_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: KITSU_BITS_USED,
} as const;
