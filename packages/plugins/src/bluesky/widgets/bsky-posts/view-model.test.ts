import { describe, expect, it, vi } from "vitest";
import { NO_POSTS, postsViewModel } from "./view-model.js";

describe("postsViewModel", () => {
  it("keeps up to five posts and a zero like count without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = postsViewModel({
      profile: { handle: "alice.bsky.social" },
      posts: [
        { text: "One", likeCount: 0, createdAt: "2024-05-01T00:00:00.000Z" },
        { text: "Two" },
        { text: "   " },
        { text: "Three", likeCount: 9 },
        { text: "Four", createdAt: "2024-05-04T00:00:00.000Z" },
        { text: "Five", likeCount: 5 },
        { text: "Six", likeCount: 6 },
      ],
      unexpected: 1,
    });
    expect(model).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "One", meta: "0", time: "2024-05-01T00:00:00.000Z" },
        { title: "Two" },
        { title: "Three", meta: "9" },
        { title: "Four", time: "2024-05-04T00:00:00.000Z" },
        { title: "Five", meta: "5" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy when posts are missing", () => {
    expect(
      postsViewModel({ profile: { handle: "alice.bsky.social" } }),
    ).toEqual({
      empty: true,
      title: NO_POSTS,
      items: [],
    });
  });
});
