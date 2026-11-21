/**
 * Pack registry for stackexchange.
 * docsPath is "stackexchange". bitsUsed is pack-level. Not yaml.
 */
import {
  STACKEXCHANGE_DEFAULT_WIDGET_IDS,
  STACKEXCHANGE_PLUGIN_ID,
  STACKEXCHANGE_WIDGET_IDS,
  STACKEXCHANGE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/stackexchange.ts";

export { STACKEXCHANGE_WIDGET_INTEGRATIONS };
export { renderReputationSvg } from "./widgets/stack-reputation/render.js";
export { renderAnswersSvg } from "./widgets/stack-answers/render.js";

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

export const STACKEXCHANGE_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Table",
] as const;

export const stackexchangePlugin = {
  id: STACKEXCHANGE_PLUGIN_ID,
  title: "Stack Exchange",
  docsPath: "stackexchange",
  widgets: STACKEXCHANGE_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    STACKEXCHANGE_WIDGET_INTEGRATIONS,
    STACKEXCHANGE_WIDGET_IDS,
  ),
  defaults: {
    widgets: STACKEXCHANGE_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: STACKEXCHANGE_BITS_USED,
} as const;
