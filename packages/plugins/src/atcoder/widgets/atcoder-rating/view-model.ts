import { atcoderRating } from "../../../../../integrations/src/atcoder/payload.ts";

export const NO_RATING = "No rating";

export type RatingViewModel =
  | { empty: true; title: string }
  | { empty: false; title: string; rank: number };

export function ratingViewModel(payload: unknown): RatingViewModel {
  const rating = atcoderRating(payload);
  if (rating === undefined) {
    return { empty: true, title: NO_RATING };
  }
  return { empty: false, title: "", rank: rating };
}
