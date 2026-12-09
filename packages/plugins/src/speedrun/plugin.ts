/**
 * Pack registry for speedrun.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "speedrun". bitsUsed is pack-level. Not yaml.
 */
import {
  SPEEDRUN_DEFAULT_WIDGET_IDS,
  SPEEDRUN_PLUGIN_ID,
  SPEEDRUN_WIDGET_IDS,
  SPEEDRUN_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/speedrun.ts";

export { renderSpeedrunPbsSvg } from "./widgets/speedrun-pbs/render.js";
export { renderSpeedrunUserSvg } from "./widgets/speedrun-user/render.js";
export { SPEEDRUN_WIDGET_INTEGRATIONS };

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

/** Pack-level union. User uses Stat. Personal bests use Table. */
export const SPEEDRUN_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Table",
] as const;

export const speedrunPlugin = {
  id: SPEEDRUN_PLUGIN_ID,
  title: "Speedrun.com",
  docsPath: "speedrun",
  widgets: SPEEDRUN_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    SPEEDRUN_WIDGET_INTEGRATIONS,
    SPEEDRUN_WIDGET_IDS,
  ),
  defaults: {
    widgets: SPEEDRUN_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: SPEEDRUN_BITS_USED,
} as const;
