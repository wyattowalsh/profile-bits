import { discogsReleases } from "../../../../../integrations/src/discogs/payload.ts";

export const NO_COLLECTION = "No collection";

export type CollectionItem = { readonly title: string; readonly meta?: string };

export type CollectionViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly CollectionItem[] };

export function collectionViewModel(payload: unknown): CollectionViewModel {
  const releases = discogsReleases(payload);
  if (releases.length < 1) {
    return { empty: true, title: NO_COLLECTION };
  }
  const items: CollectionItem[] = [];
  for (const release of releases.slice(0, 5)) {
    const parts: string[] = [];
    if (release.year !== undefined) {
      parts.push(String(release.year));
    }
    if (release.artist !== undefined) {
      parts.push(release.artist);
    }
    if (parts.length < 1) {
      items.push({ title: release.title });
    } else {
      items.push({ title: release.title, meta: parts.join(" · ") });
    }
  }
  return { empty: false, title: "", items };
}
