import { describe, expect, it, vi } from "vitest";
import { NO_RATING, ratingViewModel } from "./view-model.js";

describe("ratingViewModel", () => {
  it("reads rating, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      ratingViewModel({
        user: {
          handle: "tourist",
          rating: 3783,
          maxRating: 3979,
          rank: "legendary grandmaster",
          extra: true,
        },
        contests: [],
      }),
    ).toEqual({
      empty: false,
      title: "",
      handle: "tourist",
      rating: 3783,
      maxRating: 3979,
      rank: "legendary grandmaster",
    });
    expect(ratingViewModel({ user: { handle: "newbie", rating: 0 } })).toEqual({
      empty: false,
      title: "",
      handle: "newbie",
      rating: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a rating when the dump omits it", () => {
    expect(ratingViewModel({ user: { handle: "unrated" } })).toEqual({
      empty: true,
      title: NO_RATING,
    });
    expect(ratingViewModel({ contests: [] })).toEqual({
      empty: true,
      title: NO_RATING,
    });
    expect(
      ratingViewModel({ user: { handle: "tourist", maxRating: 1200 } }),
    ).toEqual({
      empty: false,
      title: "",
      handle: "tourist",
      maxRating: 1200,
    });
  });
});
