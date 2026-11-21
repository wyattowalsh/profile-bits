/**
 * Pack registry for hashnode.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  HASHNODE_DEFAULT_WIDGET_IDS,
  HASHNODE_PLUGIN_ID,
  HASHNODE_WIDGET_IDS,
  HASHNODE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/hashnode.ts";

export { HASHNODE_WIDGET_INTEGRATIONS };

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

export const HASHNODE_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "List",
  "Stat",
] as const;

export const hashnodePlugin = {
  id: HASHNODE_PLUGIN_ID,
  title: "Hashnode",
  docsPath: "hashnode",
  widgets: HASHNODE_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    HASHNODE_WIDGET_INTEGRATIONS,
    HASHNODE_WIDGET_IDS,
  ),
  defaults: {
    widgets: HASHNODE_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: HASHNODE_BITS_USED,
} as const;

export { renderListSvg as renderPostsSvg } from "./widgets/hashnode-posts/render.js";
export { renderStatSvg as renderFollowersSvg } from "./widgets/hashnode-followers/render.js";
