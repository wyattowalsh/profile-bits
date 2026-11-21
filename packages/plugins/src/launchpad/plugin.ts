/**
 * Pack registry for launchpad.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "launchpad". bitsUsed is pack-level. Not yaml.
 */
import {
  LAUNCHPAD_DEFAULT_WIDGET_IDS,
  LAUNCHPAD_PLUGIN_ID,
  LAUNCHPAD_WIDGET_IDS,
  LAUNCHPAD_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/launchpad.ts";

export { renderLaunchpadPpasSvg } from "./widgets/launchpad-ppas/render.js";
export { renderLaunchpadUserSvg } from "./widgets/launchpad-user/render.js";
export { LAUNCHPAD_WIDGET_INTEGRATIONS };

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

/** Pack-level union. User uses Stat. PPAs uses List. */
export const LAUNCHPAD_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "List",
] as const;

export const launchpadPlugin = {
  id: LAUNCHPAD_PLUGIN_ID,
  title: "Launchpad",
  docsPath: "launchpad",
  widgets: LAUNCHPAD_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    LAUNCHPAD_WIDGET_INTEGRATIONS,
    LAUNCHPAD_WIDGET_IDS,
  ),
  defaults: {
    widgets: LAUNCHPAD_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: LAUNCHPAD_BITS_USED,
} as const;
