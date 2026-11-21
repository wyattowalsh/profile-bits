import { codeforcesRating } from "../../../../../integrations/src/codeforces/payload.ts";

export const NO_RATING = "No rating";

export type RatingViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      handle: string;
      rating?: number;
      maxRating?: number;
      rank?: string;
    };

export function ratingViewModel(payload: unknown): RatingViewModel {
  const user = codeforcesRating(payload);
  if (
    user == null ||
    (user.rating === undefined && user.maxRating === undefined)
  ) {
    return { empty: true, title: NO_RATING };
  }
  const model: {
    empty: false;
    title: string;
    handle: string;
    rating?: number;
    maxRating?: number;
    rank?: string;
  } = {
    empty: false,
    title: "",
    handle: user.handle,
  };
  if (user.rating !== undefined) {
    model.rating = user.rating;
  }
  if (user.maxRating !== undefined) {
    model.maxRating = user.maxRating;
  }
  if (user.rank !== undefined) {
    model.rank = user.rank;
  }
  return model;
}
