import * as z from "zod";

/**
 * MusicBrainz pack catalog. This module does not import `types.ts`.
 * Auth is none: a missing token is not `fail_job`.
 * GET https://musicbrainz.org/ws/2/artist/{id}?fmt=json
 * User-Agent profile-bits. Accept application/json.
 */

export const MUSICBRAINZ_PLUGIN_ID = "musicbrainz" as const;
export const MUSICBRAINZ_INTEGRATION_ID = "musicbrainz" as const;
export const MUSICBRAINZ_AUTH = "none" as const;
/** Yaml / client identity field. MusicBrainz artist MBID. */
export const MUSICBRAINZ_IDENTITY_KEY = "id" as const;
export const MUSICBRAINZ_WIDGET_IDS = [
  "musicbrainz-artist",
  "musicbrainz-releases",
] as const;
export const MUSICBRAINZ_DEFAULT_WIDGET_IDS = ["musicbrainz-artist"] as const;
export const MUSICBRAINZ_MISSING_TOKEN_OUTCOME = "render" as const;

export const MUSICBRAINZ_WIDGET_INTEGRATIONS = {
  "musicbrainz-artist": [MUSICBRAINZ_INTEGRATION_ID],
  "musicbrainz-releases": [MUSICBRAINZ_INTEGRATION_ID],
} as const;

export const MUSICBRAINZ_ORIGIN = "https://musicbrainz.org";
export const MUSICBRAINZ_ARTIST_PATH = "/ws/2/artist/";
export const MUSICBRAINZ_ARTIST_URL = `${MUSICBRAINZ_ORIGIN}${MUSICBRAINZ_ARTIST_PATH}`;
export const MUSICBRAINZ_USER_AGENT = "profile-bits";
export const MUSICBRAINZ_ACCEPT = "application/json";
export const MUSICBRAINZ_FMT = "json";
export const MUSICBRAINZ_TIMEOUT_MS = 10_000;
export const MUSICBRAINZ_MAX_BYTES = 1_048_576;
export const MUSICBRAINZ_REDIRECT = "error" as const;
/** 401/403/404/429 fail the widget. 403 and 429 are not backoff. */
export const MUSICBRAINZ_FAIL_WIDGET_STATUSES = [401, 403, 404, 429] as const;

export const MUSICBRAINZ_ARTIST_FILENAME_DEFAULT = "musicbrainz-artist";
export const MUSICBRAINZ_RELEASES_FILENAME_DEFAULT = "musicbrainz-releases";
export const MUSICBRAINZ_ANIMATE_DEFAULT = false;

export const MusicbrainzArtistOptionsSchema = z.strictObject({
  filename: z.string().default(MUSICBRAINZ_ARTIST_FILENAME_DEFAULT),
  animate: z.boolean().default(MUSICBRAINZ_ANIMATE_DEFAULT),
});
export type MusicbrainzArtistOptions = z.infer<
  typeof MusicbrainzArtistOptionsSchema
>;

export const MusicbrainzReleasesOptionsSchema = z.strictObject({
  filename: z.string().default(MUSICBRAINZ_RELEASES_FILENAME_DEFAULT),
  animate: z.boolean().default(MUSICBRAINZ_ANIMATE_DEFAULT),
});
export type MusicbrainzReleasesOptions = z.infer<
  typeof MusicbrainzReleasesOptionsSchema
>;

export const MusicbrainzWidgetsConfigSchema = z.strictObject({
  "musicbrainz-artist": MusicbrainzArtistOptionsSchema.optional(),
  "musicbrainz-releases": MusicbrainzReleasesOptionsSchema.optional(),
});
export type MusicbrainzWidgetsConfig = z.infer<
  typeof MusicbrainzWidgetsConfigSchema
>;

/** Yaml `plugins.musicbrainz`. Identity key is `id` (MBID). */
export const MusicbrainzPluginConfigSchema = z.strictObject({
  id: z.string().min(1),
  widgets: MusicbrainzWidgetsConfigSchema.optional(),
});
export type MusicbrainzPluginConfig = z.infer<
  typeof MusicbrainzPluginConfigSchema
>;
