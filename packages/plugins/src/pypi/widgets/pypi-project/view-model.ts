import { pypiProject } from "../select-dump.js";

export const NO_PROJECT = "No project";

export type ProjectViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      description?: string;
      stats: readonly { label: string; value: string | number }[];
    };

export function projectViewModel(payload: unknown): ProjectViewModel {
  const selected = pypiProject(payload);
  if (selected == null) {
    return { empty: true, title: NO_PROJECT };
  }
  if (selected.description === undefined) {
    return { empty: false, title: selected.name, stats: selected.stats };
  }
  return {
    empty: false,
    title: selected.name,
    description: selected.description,
    stats: selected.stats,
  };
}
