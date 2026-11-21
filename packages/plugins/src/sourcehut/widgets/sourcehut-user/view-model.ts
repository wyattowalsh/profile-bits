import {
  sourcehutRepositories,
  sourcehutUser,
} from "../../../../../integrations/src/sourcehut/payload.ts";

export const NO_USER = "No user data";

export type SourcehutUserViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      label: string;
      repoCount?: number;
      detail?: string;
    };

export function sourcehutUserViewModel(
  payload: unknown,
): SourcehutUserViewModel {
  const user = sourcehutUser(payload);
  if (user == null) {
    return { empty: true, title: NO_USER };
  }
  const model: {
    empty: false;
    title: string;
    label: string;
    repoCount?: number;
    detail?: string;
  } = {
    empty: false,
    title: "",
    label: user.canonicalName ?? user.username,
  };
  const repos = sourcehutRepositories(payload);
  if (repos !== undefined) {
    model.repoCount = repos.length;
  }
  const detail = user.location ?? user.bio;
  if (detail !== undefined) {
    model.detail = detail;
  }
  return model;
}
