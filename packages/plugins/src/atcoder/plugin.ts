/**
 * Pack registry for atcoder.
 * docsPath is "atcoder". bitsUsed is pack-level. Not yaml.
 */
import {
  ATCODER_DEFAULT_WIDGET_IDS,
  ATCODER_PLUGIN_ID,
  ATCODER_WIDGET_IDS,
  ATCODER_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/atcoder.ts";

export { ATCODER_WIDGET_INTEGRATIONS };
export { renderRatingSvg } from "./widgets/atcoder-rating/render.js";
export { renderHistorySvg } from "./widgets/atcoder-history/render.js";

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

export const ATCODER_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Rank",
  "Sparkline",
] as const;

export const atcoderPlugin = {
  id: ATCODER_PLUGIN_ID,
  title: "AtCoder",
  docsPath: "atcoder",
  widgets: ATCODER_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    ATCODER_WIDGET_INTEGRATIONS,
    ATCODER_WIDGET_IDS,
  ),
  defaults: {
    widgets: ATCODER_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: ATCODER_BITS_USED,
} as const;
