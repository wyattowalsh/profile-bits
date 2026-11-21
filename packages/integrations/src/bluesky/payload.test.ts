import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";
import {
  parseBlueskyPost,
  parseBlueskyPosts,
  parseBlueskyProfile,
} from "./payload.js";

describe("bluesky payload", () => {
  it("parses the profile fixture and drops extra keys", () => {
    const profile = parseBlueskyProfile(loadFixture("profile.json"));
    expect(profile).toEqual({
      handle: "alice.bsky.social",
      displayName: "Alice",
      avatar:
        "https://cdn.bsky.app/img/avatar/plain/did:plc:example/avatar.jpg",
      followersCount: 1200,
      followsCount: 30,
      postsCount: 0,
    });
    expect(profile).not.toHaveProperty("extra_profile_key");
    expect(profile).not.toHaveProperty("description");
  });

  it("treats null, a missing handle, and a non-https avatar as an empty identity or omitted avatar", () => {
    expect(parseBlueskyProfile(null)).toBeNull();
    expect(parseBlueskyProfile({ followersCount: 1 })).toBeNull();
    expect(parseBlueskyProfile({ handle: "   " })).toBeNull();
    expect(
      parseBlueskyProfile({
        handle: "alice.bsky.social",
        avatar: "http://cdn.example/avatar.jpg",
        followersCount: 0,
      }),
    ).toEqual({
      handle: "alice.bsky.social",
      followersCount: 0,
    });
  });

  it("keeps posts, including likeCount 0, and skips blanks and non-posts", () => {
    expect(parseBlueskyPosts(loadFixture("feed.json"))).toEqual([
      {
        text: "Hello sky",
        createdAt: "2024-05-01T12:00:00.000Z",
        likeCount: 4,
      },
      {
        text: "Second post",
        createdAt: "2024-05-02T08:00:00.000Z",
        likeCount: 0,
      },
    ]);
    expect(parseBlueskyPost(loadFixture("reply.json"))).toBeNull();
    expect(parseBlueskyPosts(null)).toEqual([]);
    expect(parseBlueskyPosts({})).toEqual([]);
    const many = Array.from({ length: 6 }, (_, index) => ({
      post: {
        record: {
          $type: "app.bsky.feed.post",
          text: `Post ${index + 1}`,
        },
        likeCount: index,
      },
    }));
    expect(parseBlueskyPosts({ feed: many }).map((post) => post.text)).toEqual([
      "Post 1",
      "Post 2",
      "Post 3",
      "Post 4",
      "Post 5",
    ]);
  });
});
