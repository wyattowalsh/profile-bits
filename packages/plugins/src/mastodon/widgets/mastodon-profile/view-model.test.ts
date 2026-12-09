import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, profileViewModel } from "./view-model.js";

describe("mastodon profile view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("reads a profile, including a missing avatar, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      profileViewModel({
        profile: {
          name: "Ada",
          handle: "ada",
          avatar: "https://cdn.example/a.png",
        },
      }),
    ).toEqual({
      empty: false,
      title: "Ada",
      handle: "ada",
      avatar: "https://cdn.example/a.png",
    });
    expect(
      profileViewModel({ profile: { name: "Ada", handle: "ada" } }),
    ).toEqual({
      empty: false,
      title: "Ada",
      handle: "ada",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a profile when the dump omits it", () => {
    expect(profileViewModel({ posts: [] })).toEqual({
      empty: true,
      title: "No profile data",
    });
  });
});
