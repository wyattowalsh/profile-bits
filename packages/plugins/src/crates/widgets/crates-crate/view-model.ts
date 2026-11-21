import { cratesCrate } from "../select-dump.js";

export const NO_CRATE = "No crate";

export type CrateViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      description?: string;
      stats: readonly { label: string; value: string | number }[];
    };

export function crateViewModel(payload: unknown): CrateViewModel {
  const selected = cratesCrate(payload);
  if (selected == null) {
    return { empty: true, title: NO_CRATE };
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
