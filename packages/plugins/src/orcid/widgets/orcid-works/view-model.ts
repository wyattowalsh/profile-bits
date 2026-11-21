import { orcidWorks } from "../../../../../integrations/src/orcid/payload.ts";

export const NO_WORKS = "No works data";

const LIMIT = 4;

export type OrcidWorksViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function orcidWorksViewModel(payload: unknown): OrcidWorksViewModel {
  const works = orcidWorks(payload);
  if (works === undefined || works.length < 1) {
    return { empty: true, title: NO_WORKS };
  }
  return {
    empty: false,
    title: "",
    headers: ["Title", "Year", "Type"],
    rows: works
      .slice(0, LIMIT)
      .map((work) => [work.title, work.year ?? "", work.type ?? ""]),
  };
}
