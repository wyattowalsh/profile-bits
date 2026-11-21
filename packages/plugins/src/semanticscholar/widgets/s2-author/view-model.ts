import { s2Author } from "../../../../../integrations/src/semanticscholar/payload.ts";

export const NO_AUTHOR = "No author data";

export type S2AuthorViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function s2AuthorViewModel(payload: unknown): S2AuthorViewModel {
  const author = s2Author(payload);
  if (author == null) {
    return { empty: true, title: NO_AUTHOR };
  }
  const rows: string[][] = [];
  if (author.name !== undefined) {
    rows.push(["Name", author.name]);
  }
  if (author.affiliations !== undefined && author.affiliations.length > 0) {
    rows.push(["Affiliation", author.affiliations.join(", ")]);
  }
  if (author.paperCount !== undefined) {
    rows.push(["Papers", String(author.paperCount)]);
  }
  if (author.citationCount !== undefined) {
    rows.push(["Citations", String(author.citationCount)]);
  }
  if (author.hIndex !== undefined) {
    rows.push(["h-index", String(author.hIndex)]);
  }
  if (rows.length < 1) {
    return { empty: true, title: NO_AUTHOR };
  }
  return { empty: false, title: "", headers: ["Field", "Value"], rows };
}
