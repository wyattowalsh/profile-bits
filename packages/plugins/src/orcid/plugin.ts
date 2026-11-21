/**
 * Pack registry for orcid.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "orcid". bitsUsed is pack-level. Not yaml.
 */
import {
  ORCID_DEFAULT_WIDGET_IDS,
  ORCID_PLUGIN_ID,
  ORCID_WIDGET_IDS,
  ORCID_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/orcid.ts";

export { renderOrcidPersonSvg } from "./widgets/orcid-person/render.js";
export { renderOrcidWorksSvg } from "./widgets/orcid-works/render.js";
export { ORCID_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Person uses Stat. Works uses Table. */
export const ORCID_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Table",
] as const;

export const orcidPlugin = {
  id: ORCID_PLUGIN_ID,
  title: "ORCID",
  docsPath: "orcid",
  widgets: ORCID_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    ORCID_WIDGET_INTEGRATIONS,
    ORCID_WIDGET_IDS,
  ),
  defaults: {
    widgets: ORCID_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: ORCID_BITS_USED,
} as const;
