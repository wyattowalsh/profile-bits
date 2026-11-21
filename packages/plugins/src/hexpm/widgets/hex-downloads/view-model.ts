import { hexpmSeries } from "../../../../../integrations/src/hexpm/payload.ts";

export const EMPTY_SENTENCE = "No downloads";

export type CardModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function viewModel(payload: unknown): CardModel {
  const selected = hexpmSeries(payload);
  if (selected == null) {
    return { empty: true, title: EMPTY_SENTENCE };
  }
  return { empty: false, title: selected.name, values: selected.values };
}
