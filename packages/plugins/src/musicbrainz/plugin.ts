/**
 * Pack registry for musicbrainz.
 * integrations equal deriveIntegrationUnion of the local widget map.
 * docsPath is "musicbrainz". bitsUsed is pack-level. Not yaml.
 */
import {
  MUSICBRAINZ_DEFAULT_WIDGET_IDS,
  MUSICBRAINZ_PLUGIN_ID,
  MUSICBRAINZ_WIDGET_IDS,
  MUSICBRAINZ_WIDGET_INTEGRATIONS,
} from "../../../core/src/catalog/musicbrainz.ts";

export { renderMusicbrainzArtistSvg } from "./widgets/musicbrainz-artist/render.js";
export { renderMusicbrainzReleasesSvg } from "./widgets/musicbrainz-releases/render.js";
export { MUSICBRAINZ_WIDGET_INTEGRATIONS };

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

/** Pack-level union. Artist uses Image. Releases uses List. */
export const MUSICBRAINZ_BITS_USED = [
  "Theme",
  "Frame",
  "Stack",
  "Row",
  "Text",
  "Muted",
  "Image",
  "List",
] as const;

export const musicbrainzPlugin = {
  id: MUSICBRAINZ_PLUGIN_ID,
  title: "MusicBrainz",
  docsPath: "musicbrainz",
  widgets: MUSICBRAINZ_WIDGET_IDS,
  integrations: deriveIntegrationUnion(
    MUSICBRAINZ_WIDGET_INTEGRATIONS,
    MUSICBRAINZ_WIDGET_IDS,
  ),
  defaults: {
    widgets: MUSICBRAINZ_DEFAULT_WIDGET_IDS,
  },
  bitsUsed: MUSICBRAINZ_BITS_USED,
} as const;
