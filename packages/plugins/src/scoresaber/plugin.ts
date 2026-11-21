/**
 * Pack registry for scoresaber.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "scoresaber". bitsUsed is pack-level. Not yaml.
 */
import {
  SCORESABER_DEFAULT_WIDGET_IDS,
  SCORESABER_PLUGIN_ID,
  SCORESABER_WIDGET_IDS,
  SCORESABER_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/scoresaber.ts";

export { SCORESABER_WIDGET_INTEGRATIONS };
export { renderScoresaberPlayerSvg } from "./widgets/scoresaber-player/render.js";
export { renderScoresaberScoresSvg } from "./widgets/scoresaber-scores/render.js";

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

/** Pack-level union. Player uses Rank. Scores uses List. */
export const SCORESABER_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Rank",
  "List",
] as const;

export const scoresaberPlugin = {
  id: SCORESABER_PLUGIN_ID,
  title: "ScoreSaber",
  docsPath: "scoresaber",
  widgets: SCORESABER_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    SCORESABER_WIDGET_INTEGRATIONS,
    SCORESABER_WIDGET_IDS,
  ),
  defaults: {
    widgets: SCORESABER_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: SCORESABER_BITS_USED,
} as const;
