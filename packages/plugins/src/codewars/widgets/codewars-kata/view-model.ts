import { type CodewarsListItem, codewarsKata } from "../select-dump.js";

export const NO_KATA = "No kata data";

export type KataViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      rating?: number;
      items: readonly CodewarsListItem[];
    };

export function kataViewModel(payload: unknown): KataViewModel {
  const kata = codewarsKata(payload);
  if (kata == null) {
    return { empty: true, title: NO_KATA };
  }
  if (kata.rating === undefined) {
    return { empty: false, title: "", items: kata.items };
  }
  return {
    empty: false,
    title: "",
    rating: kata.rating,
    items: kata.items,
  };
}
