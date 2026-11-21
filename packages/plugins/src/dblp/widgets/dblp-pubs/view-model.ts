import { dblpPublications } from "../../../../../integrations/src/dblp/payload.ts";

export const NO_PUBLICATIONS = "No pubs data";

const LIMIT = 4;

export type DblpPubItem = {
  readonly title: string;
  readonly meta?: string;
};

export type DblpPubsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly DblpPubItem[] };

export function dblpPubsViewModel(payload: unknown): DblpPubsViewModel {
  const publications = dblpPublications(payload);
  if (publications === undefined || publications.length < 1) {
    return { empty: true, title: NO_PUBLICATIONS };
  }
  return {
    empty: false,
    title: "",
    items: publications.slice(0, LIMIT).map((pub) => {
      const item: DblpPubItem = { title: pub.title };
      const meta = [pub.venue, pub.year]
        .filter((part): part is string => part !== undefined)
        .join(" ");
      if (meta.length > 0) {
        item.meta = meta;
      }
      return item;
    }),
  };
}
