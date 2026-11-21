import { packagistStat } from "../../../../../integrations/src/packagist/payload.ts";

export const EMPTY_SENTENCE = "No package";

export type CardModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      description?: string;
      stats: readonly { label: string; value: string | number }[];
    };

export function viewModel(payload: unknown): CardModel {
  const selected = packagistStat(payload);
  if (selected == null) {
    return { empty: true, title: EMPTY_SENTENCE };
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
