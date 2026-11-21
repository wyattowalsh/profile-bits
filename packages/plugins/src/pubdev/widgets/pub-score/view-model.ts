import { pubdevScore } from "../../../../../integrations/src/pubdev/payload.ts";

export const EMPTY_SENTENCE = "No score";

export type CardModel =
  | { empty: true; title: string }
  | { empty: false; title: string; score: number };

export function viewModel(payload: unknown): CardModel {
  const selected = pubdevScore(payload);
  if (selected == null) {
    return { empty: true, title: EMPTY_SENTENCE };
  }
  return { empty: false, title: selected.name, score: selected.score };
}
