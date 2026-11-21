import { openalexAuthor } from "../../../../../integrations/src/openalex/payload.ts";

export const NO_CITATIONS = "No citation data";

export type CitationsViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; value: number };

export function citationsViewModel(payload: unknown): CitationsViewModel {
  const author = openalexAuthor(payload);
  if (author?.citedByCount === undefined) {
    return { empty: true, title: NO_CITATIONS };
  }
  return { empty: false, title: "", value: author.citedByCount };
}
