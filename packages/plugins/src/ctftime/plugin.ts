/**
 * Pack registry for ctftime.
 * docsPath is "ctftime". bitsUsed is pack-level. Not yaml.
 */
import {
  CTFTIME_DEFAULT_WIDGET_IDS,
  CTFTIME_PLUGIN_ID,
  CTFTIME_WIDGET_IDS,
  CTFTIME_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/ctftime.ts";

export { renderEventsSvg } from "./widgets/ctftime-events/render.js";
export { renderUserSvg } from "./widgets/ctftime-user/render.js";
export { CTFTIME_WIDGET_INTEGRATIONS };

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

export const CTFTIME_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Timeline",
] as const;

export const ctftimePlugin = {
  id: CTFTIME_PLUGIN_ID,
  title: "CTFtime",
  docsPath: "ctftime",
  widgets: CTFTIME_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CTFTIME_WIDGET_INTEGRATIONS,
    CTFTIME_WIDGET_IDS,
  ),
  defaults: {
    widgets: CTFTIME_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: CTFTIME_BITS_USED,
} as const;
