/**
 * Pack registry for bitbucket.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "bitbucket". bitsUsed is pack-level. Not yaml.
 */
import {
  BITBUCKET_DEFAULT_WIDGET_IDS,
  BITBUCKET_PLUGIN_ID,
  BITBUCKET_WIDGET_IDS,
  BITBUCKET_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/bitbucket.ts";

export { BITBUCKET_WIDGET_INTEGRATIONS };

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

/** Pack-level union. bitbucket-user uses Image. bitbucket-repos uses List. */
export const BITBUCKET_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "List",
] as const;

export const bitbucketPlugin = {
  id: BITBUCKET_PLUGIN_ID,
  title: "Bitbucket",
  docsPath: "bitbucket",
  widgets: BITBUCKET_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    BITBUCKET_WIDGET_INTEGRATIONS,
    BITBUCKET_WIDGET_IDS,
  ),
  defaults: {
    widgets: BITBUCKET_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: BITBUCKET_BITS_USED,
} as const;
