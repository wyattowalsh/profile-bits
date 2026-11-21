/**
 * Pack registry for sourcehut.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "sourcehut". bitsUsed is pack-level. Not yaml.
 */
import {
  SOURCEHUT_DEFAULT_WIDGET_IDS,
  SOURCEHUT_PLUGIN_ID,
  SOURCEHUT_WIDGET_IDS,
  SOURCEHUT_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/sourcehut.ts";

export { renderSourcehutReposSvg } from "./widgets/sourcehut-repos/render.js";
export { renderSourcehutUserSvg } from "./widgets/sourcehut-user/render.js";
export { SOURCEHUT_WIDGET_INTEGRATIONS };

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

/** Pack-level union. User uses Stat. Repos uses List. */
export const SOURCEHUT_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "List",
] as const;

export const sourcehutPlugin = {
  id: SOURCEHUT_PLUGIN_ID,
  title: "Sourcehut",
  docsPath: "sourcehut",
  widgets: SOURCEHUT_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    SOURCEHUT_WIDGET_INTEGRATIONS,
    SOURCEHUT_WIDGET_IDS,
  ),
  defaults: {
    widgets: SOURCEHUT_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: SOURCEHUT_BITS_USED,
} as const;
