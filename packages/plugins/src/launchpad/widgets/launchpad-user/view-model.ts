import { launchpadPerson } from "../../../../../integrations/src/launchpad/payload.ts";

export const NO_USER = "No user data";

export type LaunchpadUserViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name: string;
      karma?: number;
    };

export function launchpadUserViewModel(
  payload: unknown,
): LaunchpadUserViewModel {
  const person = launchpadPerson(payload);
  if (person == null) {
    return { empty: true, title: NO_USER };
  }
  const model: {
    empty: false;
    title: string;
    name: string;
    karma?: number;
  } = {
    empty: false,
    title: "",
    name: person.displayName ?? person.name,
  };
  if (person.karma !== undefined) {
    model.karma = person.karma;
  }
  return model;
}
