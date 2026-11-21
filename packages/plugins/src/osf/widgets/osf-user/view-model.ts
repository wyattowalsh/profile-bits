import {
  osfNodes,
  osfUser,
} from "../../../../../integrations/src/osf/payload.ts";

export const NO_USER = "No user data";

export type OsfUserViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      name?: string;
      nodes?: number;
    };

export function osfUserViewModel(payload: unknown): OsfUserViewModel {
  const user = osfUser(payload);
  const nodes = osfNodes(payload);
  if (user == null || (user.fullName === undefined && nodes === undefined)) {
    return { empty: true, title: NO_USER };
  }
  const model: {
    empty: false;
    title: string;
    name?: string;
    nodes?: number;
  } = { empty: false, title: "" };
  if (user.fullName !== undefined) {
    model.name = user.fullName;
  }
  if (nodes !== undefined) {
    model.nodes = nodes.length;
  }
  return model;
}
