import {
  orcidPerson,
  orcidWorks,
} from "../../../../../integrations/src/orcid/payload.ts";

export const NO_PERSON = "No person data";

export type OrcidPersonViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name?: string;
      works?: number;
    };

export function orcidPersonViewModel(payload: unknown): OrcidPersonViewModel {
  const person = orcidPerson(payload);
  const works = orcidWorks(payload);
  if (person == null || (person.name === undefined && works === undefined)) {
    return { empty: true, title: NO_PERSON };
  }
  const model: {
    empty: false;
    title: string;
    name?: string;
    works?: number;
  } = { empty: false, title: "" };
  if (person.name !== undefined) {
    model.name = person.name;
  }
  if (works !== undefined) {
    model.works = works.length;
  }
  return model;
}
