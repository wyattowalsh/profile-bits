import { describe, expect, it, vi } from "vitest";
import { NO_RATING, ratingViewModel } from "./view-model.js";

describe("ratingViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(ratingViewModel({ history: [{ newRating: 0 }] }).empty).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(ratingViewModel({}).empty).toBe(true);
    expect(ratingViewModel({}).title).toBe(NO_RATING);
  });
});
