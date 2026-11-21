/**
 * Pack registry for opendota.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "opendota". bitsUsed is pack-level. Not yaml.
 */
import {
  OPENDOTA_DEFAULT_WIDGET_IDS,
  OPENDOTA_PLUGIN_ID,
  OPENDOTA_WIDGET_IDS,
  OPENDOTA_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/opendota.ts";

export { OPENDOTA_WIDGET_INTEGRATIONS };

export { renderOpendotaHeroesSvg } from "./widgets/opendota-heroes/render.js";
export { renderOpendotaPlayerSvg } from "./widgets/opendota-player/render.js";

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

/** Pack-level union. Player uses Stat. Heroes uses Table. */
export const OPENDOTA_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Table",
] as const;

export const opendotaPlugin = {
  id: OPENDOTA_PLUGIN_ID,
  title: "OpenDota",
  docsPath: "opendota",
  widgets: OPENDOTA_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    OPENDOTA_WIDGET_INTEGRATIONS,
    OPENDOTA_WIDGET_IDS,
  ),
  defaults: {
    widgets: OPENDOTA_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: OPENDOTA_BITS_USED,
} as const;
