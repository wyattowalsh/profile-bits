import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, postsViewModel } from "./view-model.js";

describe("mastodon timeline view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("keeps a post time and does not invent a label", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      postsViewModel({
        posts: [{ label: "Hello", time: "2026-03-01T00:00:00.000Z" }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      events: [{ label: "Hello", time: "2026-03-01T00:00:00.000Z" }],
    });
    expect(postsViewModel({ posts: [{ label: "   " }] })).toEqual({
      empty: true,
      title: "No posts data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
