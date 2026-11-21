import { atcoderHistory } from "../../../../../integrations/src/atcoder/payload.ts";

export const NO_HISTORY = "No history";

export type HistoryViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; values: readonly number[] };

export function historyViewModel(payload: unknown): HistoryViewModel {
  const values = atcoderHistory(payload);
  if (values.length < 1) {
    return { empty: true, title: NO_HISTORY };
  }
  return { empty: false, title: "", values };
}
