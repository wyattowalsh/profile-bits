/**
 * Pack registry for monkeytype.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "monkeytype". bitsUsed is pack-level. Not yaml.
 */
import {
  MONKEYTYPE_DEFAULT_WIDGET_IDS,
  MONKEYTYPE_PLUGIN_ID,
  MONKEYTYPE_WIDGET_IDS,
  MONKEYTYPE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/monkeytype.ts";

export { renderMonkeytypePbsSvg } from "./widgets/monkeytype-pbs/render.js";
export { renderMonkeytypeProfileSvg } from "./widgets/monkeytype-profile/render.js";
export { MONKEYTYPE_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Profile uses Stat. Personal bests use Sparkline. */
export const MONKEYTYPE_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const monkeytypePlugin = {
  id: MONKEYTYPE_PLUGIN_ID,
  title: "Monkeytype",
  docsPath: "monkeytype",
  widgets: MONKEYTYPE_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    MONKEYTYPE_WIDGET_INTEGRATIONS,
    MONKEYTYPE_WIDGET_IDS,
  ),
  defaults: {
    widgets: MONKEYTYPE_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: MONKEYTYPE_BITS_USED,
} as const;
