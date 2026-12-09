import { openalexAuthor } from "../../../../../integrations/src/openalex/payload.ts";

export const NO_WORKS = "No works data";

export type WorksViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function worksViewModel(payload: unknown): WorksViewModel {
  const author = openalexAuthor(payload);
  if (author?.worksCount === undefined) {
    return { empty: true, title: NO_WORKS };
  }
  return {
    empty: false,
    title: "",
    headers: ["Works"],
    rows: [[String(author.worksCount)]],
  };
}
