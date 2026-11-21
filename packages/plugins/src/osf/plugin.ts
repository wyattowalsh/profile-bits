/**
 * Pack registry for osf.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "osf". bitsUsed is pack-level. Not yaml.
 */
import {
  OSF_DEFAULT_WIDGET_IDS,
  OSF_PLUGIN_ID,
  OSF_WIDGET_IDS,
  OSF_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/osf.ts";

export { renderOsfNodesSvg } from "./widgets/osf-nodes/render.js";
export { renderOsfUserSvg } from "./widgets/osf-user/render.js";
export { OSF_WIDGET_INTEGRATIONS };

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

/** Pack-level union. User uses Stat. Nodes uses List. */
export const OSF_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "List",
] as const;

export const osfPlugin = {
  id: OSF_PLUGIN_ID,
  title: "OSF",
  docsPath: "osf",
  widgets: OSF_WIDGET_IDS,
  integrations: deriveIntegrationUnion(OSF_WIDGET_INTEGRATIONS, OSF_WIDGET_IDS),
  defaults: {
    widgets: OSF_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: OSF_BITS_USED,
} as const;
