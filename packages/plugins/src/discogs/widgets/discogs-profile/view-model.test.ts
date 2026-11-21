import { describe, expect, it, vi } from "vitest";
import { NO_PROFILE, profileViewModel } from "./view-model.js";

describe("discogs profileViewModel", () => {
  it("reads a zero collection count and an https avatar without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      profileViewModel({
        profile: {
          id: "collector",
          name: "Ada",
          avatarUrl: "https://i.discogs.com/a.jpg",
          collectionCount: 0,
        },
      }),
    ).toEqual({
      empty: false,
      title: "",
      name: "Ada",
      image: "https://i.discogs.com/a.jpg",
      detail: "0 in collection",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent an avatar or a count when they are omitted", () => {
    expect(profileViewModel({ profile: { id: "collector" } })).toEqual({
      empty: false,
      title: "",
      name: "collector",
    });
    expect(profileViewModel({})).toEqual({ empty: true, title: NO_PROFILE });
  });
});
