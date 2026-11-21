import {
  CRATES_PACK_DEFAULT_WIDGETS,
  CRATES_PLUGIN_ID,
  CRATES_WIDGET_IDS,
  CRATES_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/crates.ts";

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

/** Pack-level union. Downloads uses Sparkline. Crate uses Stat. */
export const CRATES_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "Stat",
] as const;

export const cratesPlugin = {
  id: CRATES_PLUGIN_ID,
  title: "Crates",
  docsPath: "crates",
  widgets: CRATES_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    CRATES_WIDGET_INTEGRATIONS,
    CRATES_WIDGET_IDS,
  ),
  defaults: {
    widgets: [...CRATES_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: CRATES_BITS_USED,
} as const;
