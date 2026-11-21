/**
 * Pack registry for codeberg.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  CODEBERG_DEFAULT_WIDGET_IDS,
  CODEBERG_PLUGIN_ID,
  CODEBERG_WIDGET_IDS,
  CODEBERG_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codeberg.ts";

export { CODEBERG_WIDGET_INTEGRATIONS };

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

export const CODEBERG_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "List",
  "Stat",
] as const;

export const codebergPlugin = {
  id: CODEBERG_PLUGIN_ID,
  title: "Codeberg",
  docsPath: "codeberg",
  widgets: CODEBERG_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CODEBERG_WIDGET_INTEGRATIONS,
    CODEBERG_WIDGET_IDS,
  ),
  defaults: {
    widgets: CODEBERG_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: CODEBERG_BITS_USED,
} as const;

export { renderListSvg as renderReposSvg } from "./widgets/codeberg-repos/render.js";
export { renderStatSvg as renderStarsSvg } from "./widgets/codeberg-stars/render.js";
