/**
 * Pack registry for dockerhub.
 * bitsUsed is pack-level. Not yaml.
 */
import {
  DOCKERHUB_DEFAULT_WIDGET_IDS,
  DOCKERHUB_PLUGIN_ID,
  DOCKERHUB_WIDGET_IDS,
  DOCKERHUB_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/dockerhub.ts";

export { DOCKERHUB_WIDGET_INTEGRATIONS };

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

export const DOCKERHUB_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Sparkline",
  "Stat",
] as const;

export const dockerhubPlugin = {
  id: DOCKERHUB_PLUGIN_ID,
  title: "Docker Hub",
  docsPath: "dockerhub",
  widgets: DOCKERHUB_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    DOCKERHUB_WIDGET_INTEGRATIONS,
    DOCKERHUB_WIDGET_IDS,
  ),
  defaults: {
    widgets: DOCKERHUB_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: DOCKERHUB_BITS_USED,
} as const;

export { renderSparkSvg as renderPullsSvg } from "./widgets/docker-pulls/render.js";
export { renderRepoSvg as renderRepoSvg } from "./widgets/docker-repo/render.js";
