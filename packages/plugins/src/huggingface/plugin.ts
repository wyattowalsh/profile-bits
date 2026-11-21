/**
 * Pack registry for huggingface.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  HUGGINGFACE_DEFAULT_WIDGET_IDS,
  HUGGINGFACE_PLUGIN_ID,
  HUGGINGFACE_WIDGET_IDS,
  HUGGINGFACE_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/huggingface.ts";

export { HUGGINGFACE_WIDGET_INTEGRATIONS };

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

export const HUGGINGFACE_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "List",
  "Ring",
] as const;

export const huggingfacePlugin = {
  id: HUGGINGFACE_PLUGIN_ID,
  title: "Hugging Face",
  docsPath: "huggingface",
  widgets: HUGGINGFACE_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    HUGGINGFACE_WIDGET_INTEGRATIONS,
    HUGGINGFACE_WIDGET_IDS,
  ),
  defaults: {
    widgets: HUGGINGFACE_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: HUGGINGFACE_BITS_USED,
} as const;

export { renderListSvg as renderModelsSvg } from "./widgets/hf-models/render.js";
export { renderRingSvg as renderLikesSvg } from "./widgets/hf-likes/render.js";
