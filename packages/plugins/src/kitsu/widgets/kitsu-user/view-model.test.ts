import { describe, expect, it, vi } from "vitest";
import { NO_USER, userViewModel } from "./view-model.js";

describe("kitsu userViewModel", () => {
  it("reads followers 0 without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      userViewModel({
        user: { id: "9", name: "josh", followersCount: 0, ratingsCount: 3 },
      }),
    ).toEqual({
      empty: false,
      title: "",
      name: "josh",
      stats: [
        { label: "Followers", value: 0 },
        { label: "Ratings", value: 3 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a stat when the dump omits them", () => {
    expect(userViewModel({ user: { id: "9", name: "josh" } })).toEqual({
      empty: true,
      title: NO_USER,
    });
    expect(userViewModel({})).toEqual({ empty: true, title: NO_USER });
  });
});
