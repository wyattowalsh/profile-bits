/**
 * Pack registry for codeforces.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "codeforces". bitsUsed is pack-level. Not yaml.
 */
import {
  CODEFORCES_DEFAULT_WIDGET_IDS,
  CODEFORCES_PLUGIN_ID,
  CODEFORCES_WIDGET_IDS,
  CODEFORCES_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/codeforces.ts";

export { CODEFORCES_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Rating uses Stat. Contests uses Rank and Calendar. */
export const CODEFORCES_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Rank",
  "Calendar",
] as const;

export const codeforcesPlugin = {
  id: CODEFORCES_PLUGIN_ID,
  title: "Codeforces",
  docsPath: "codeforces",
  widgets: CODEFORCES_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CODEFORCES_WIDGET_INTEGRATIONS,
    CODEFORCES_WIDGET_IDS,
  ),
  defaults: {
    widgets: CODEFORCES_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: CODEFORCES_BITS_USED,
} as const;
