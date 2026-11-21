import { musicbrainzReleases } from "../../../../../integrations/src/musicbrainz/payload.ts";

export const NO_RELEASES = "No releases";

export type ReleaseItem = { readonly title: string; readonly meta?: string };

export type ReleasesViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly ReleaseItem[] };

export function releasesViewModel(payload: unknown): ReleasesViewModel {
  const releases = musicbrainzReleases(payload);
  if (releases.length < 1) {
    return { empty: true, title: NO_RELEASES };
  }
  const items: ReleaseItem[] = [];
  for (const release of releases.slice(0, 5)) {
    if (release.date === undefined) {
      items.push({ title: release.title });
    } else {
      items.push({ title: release.title, meta: release.date });
    }
  }
  return { empty: false, title: "", items };
}
