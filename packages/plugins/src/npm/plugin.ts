import { CARD_HEIGHT, CARD_WIDTH } from "@profile-bits/core";
import {
  NPM_PACK_DEFAULT_WIDGETS,
  NPM_WIDGET_INTEGRATIONS,
  type NpmWidgetId,
} from "../../../core/src/catalog/npm.js";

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

const widgets = [
  "npm-downloads",
  "npm-package",
] as const satisfies readonly NpmWidgetId[];

/** Pack-level union. npm-downloads uses Sparkline and Stat. Not yaml. */
export const NPM_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Stat",
  "Sparkline",
] as const;

export const npmPlugin = {
  id: "npm",
  title: "npm",
  docsPath: "npm",
  widgets,
  integrations: deriveIntegrationUnion(NPM_WIDGET_INTEGRATIONS, widgets),
  defaults: {
    widgets: [...NPM_PACK_DEFAULT_WIDGETS],
  },
  bitsUsed: NPM_BITS_USED,
  size: { width: CARD_WIDTH, height: CARD_HEIGHT },
} as const;
