import { describe, expect, it, vi } from "vitest";
import { redditPosts } from "../select-dump.js";
import {
  NO_POSTS,
  REDDIT_POSTS_VISIBLE,
  redditPostsViewModel,
} from "./view-model.js";

describe("redditPostsViewModel", () => {
  it("renders an empty list when the dump has no posts and does not fetch", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      redditPostsViewModel({
        about: { data: { name: "spez", link_karma: 1 } },
      }),
    ).toEqual({ empty: true, title: NO_POSTS, items: [] });
    expect(redditPostsViewModel({ posts: [] })).toEqual({
      empty: true,
      title: NO_POSTS,
      items: [],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps a zero score and slices only the visible card", () => {
    const posts = Array.from(
      { length: REDDIT_POSTS_VISIBLE + 1 },
      (_, index) => ({
        title: `Post ${index}`,
        score: index,
      }),
    );
    const payload = { posts, extra: true };
    const model = redditPostsViewModel(payload);
    expect(redditPosts(payload)).toHaveLength(REDDIT_POSTS_VISIBLE + 1);
    expect(model.empty).toBe(false);
    expect(model.items).toHaveLength(REDDIT_POSTS_VISIBLE);
    expect(model.items[0]).toEqual({ title: "Post 0", meta: "0" });
    expect(model.items.at(-1)?.title).toBe(`Post ${REDDIT_POSTS_VISIBLE - 1}`);
  });
});
