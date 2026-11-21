import { sourcehutRepositories } from "../../../../../integrations/src/sourcehut/payload.ts";

export const NO_REPOS = "No repos data";
export const NO_REPOSITORIES = NO_REPOS;

const LIMIT = 4;

export type SourcehutRepoItem = {
  readonly title: string;
  readonly meta?: string;
};

export type SourcehutReposViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; items: readonly SourcehutRepoItem[] };

export function sourcehutReposViewModel(
  payload: unknown,
): SourcehutReposViewModel {
  const repos = sourcehutRepositories(payload);
  if (repos === undefined || repos.length < 1) {
    return { empty: true, title: NO_REPOS };
  }
  return {
    empty: false,
    title: "",
    items: repos.slice(0, LIMIT).map((repo) => {
      const item: SourcehutRepoItem = { title: repo.name };
      const meta = repo.description ?? repo.visibility;
      if (meta !== undefined) {
        item.meta = meta;
      }
      return item;
    }),
  };
}
