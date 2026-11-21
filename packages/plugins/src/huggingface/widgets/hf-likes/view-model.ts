import { hfModels } from "../../../../../integrations/src/huggingface/payload.ts";

export const EMPTY_TITLE = "No likes data";

export type RingViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; value: number };

/** Ring is the top model's share of reported likes. Omitted likes are skipped. */
export function ringViewModel(payload: unknown): RingViewModel {
  const likes = hfModels(payload).flatMap((model) =>
    model.likes === undefined ? [] : [model.likes],
  );
  if (likes.length === 0) {
    return { empty: true, title: EMPTY_TITLE };
  }
  const total = likes.reduce((sum, value) => sum + value, 0);
  const top = likes.reduce((max, value) => Math.max(max, value), 0);
  const value = total === 0 ? 0 : Math.round((top / total) * 100);
  return { empty: false, title: "", value };
}
