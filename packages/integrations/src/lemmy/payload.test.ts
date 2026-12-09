import { describe, expect, it } from "vitest";
import { lemmyPosts, lemmyProfile, parseLemmyUser } from "./payload.js";

describe("lemmy payload", () => {
  it("parses the person and posts and drops an http avatar", () => {
    expect(
      parseLemmyUser({
        person_view: {
          person: {
            name: "dessalines",
            display_name: " Dess ",
            avatar: "http://cdn.example/a.png",
          },
        },
        posts: [
          { post: { id: 1, name: " Hello ", published: "2026-03-01" } },
          { post: { id: 2, name: "   " } },
        ],
      }),
    ).toEqual({
      profile: { name: "Dess", handle: "dessalines" },
      posts: [{ label: "Hello", time: "2026-03-01" }],
    });
  });

  it("treats a missing person as an empty identity", () => {
    expect(parseLemmyUser({ posts: [] })).toBeNull();
    expect(lemmyProfile({})).toBeNull();
    expect(
      lemmyPosts({ profile: { name: "Dess", handle: "dessalines" } }),
    ).toEqual([]);
  });
});
