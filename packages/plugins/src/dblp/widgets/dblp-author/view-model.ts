import { dblpAuthor } from "../../../../../integrations/src/dblp/payload.ts";

export const NO_AUTHOR = "No author data";

export type DblpAuthorViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function dblpAuthorViewModel(payload: unknown): DblpAuthorViewModel {
  const author = dblpAuthor(payload);
  if (author == null) {
    return { empty: true, title: NO_AUTHOR };
  }
  const rows: string[][] = [["Name", author.name]];
  if (author.url !== undefined) {
    rows.push(["URL", author.url]);
  }
  return { empty: false, title: "", headers: ["Field", "Value"], rows };
}
