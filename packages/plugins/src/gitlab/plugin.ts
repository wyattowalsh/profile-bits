/**
 * Pack registry for gitlab.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "gitlab". bitsUsed is pack-level. Not yaml.
 */
import {
  GITLAB_DEFAULT_WIDGET_IDS,
  GITLAB_PLUGIN_ID,
  GITLAB_WIDGET_IDS,
  GITLAB_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/gitlab.ts";

export { GITLAB_WIDGET_INTEGRATIONS };
export { renderActivitySvg } from "./widgets/gitlab-activity/render.js";
export { renderProjectsSvg } from "./widgets/gitlab-projects/render.js";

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

/** Pack-level union. Projects uses List. Activity uses Calendar. */
export const GITLAB_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "List",
  "Calendar",
] as const;

export const gitlabPlugin = {
  id: GITLAB_PLUGIN_ID,
  title: "GitLab",
  docsPath: "gitlab",
  widgets: GITLAB_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    GITLAB_WIDGET_INTEGRATIONS,
    GITLAB_WIDGET_IDS,
  ),
  defaults: {
    widgets: GITLAB_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: GITLAB_BITS_USED,
} as const;
