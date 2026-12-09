import { describe, expect, it } from "vitest";
import {
  hashnodeFollowers,
  hashnodePosts,
  parseHashnodeData,
} from "./payload.js";

describe("hashnode payload", () => {
  it("keeps zero followers and omits a missing reaction count", () => {
    expect(
      parseHashnodeData({
        user: {
          username: " ada ",
          followersCount: 0,
          posts: {
            nodes: [
              {
                title: " Hello ",
                publishedAt: "2026-03-01",
                reactionCount: null,
              },
              { title: "Noted", reactionCount: 0 },
              { title: "   " },
            ],
          },
        },
      }),
    ).toEqual({
      username: "ada",
      followersCount: 0,
      posts: [
        { title: "Hello", meta: "2026-03-01" },
        { title: "Noted", meta: "0 reactions" },
      ],
    });
    expect(hashnodeFollowers({ followersCount: 0 })).toBe(0);
    expect(hashnodeFollowers({ username: "ada" })).toBeUndefined();
    expect(hashnodePosts({ posts: [{ title: "Hello" }] })).toEqual([
      { title: "Hello" },
    ]);
  });

  it("treats a null user as an empty identity", () => {
    expect(parseHashnodeData({ user: null })).toBeNull();
    expect(parseHashnodeData({})).toBeNull();
  });
});
