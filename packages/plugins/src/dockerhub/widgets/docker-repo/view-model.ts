import { dockerRepo } from "../../../../../integrations/src/dockerhub/payload.ts";

export const EMPTY_TITLE = "No repo data";

export type RepoViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; name: string; stars?: number };

export function repoViewModel(payload: unknown): RepoViewModel {
  const repo = dockerRepo(payload);
  if (repo == null) {
    return { empty: true, title: EMPTY_TITLE };
  }
  const model: {
    empty: false;
    title: string;
    name: string;
    stars?: number;
  } = {
    empty: false,
    title: "",
    name: repo.name,
  };
  if (repo.stars !== undefined) {
    model.stars = repo.stars;
  }
  return model;
}
