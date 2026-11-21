import { describe, expect, it, vi } from "vitest";
import { NO_PROFILE, profileViewModel } from "./view-model.js";

const DUMP = {
  profile: {
    handle: "alice.bsky.social",
    displayName: "Alice",
    avatar: "https://cdn.bsky.app/img/avatar/plain/did:plc:example/avatar.jpg",
    followersCount: 1200,
    followsCount: 30,
    postsCount: 0,
    extra: true,
  },
  posts: [{ text: "Ignored", likeCount: 1 }],
  unexpected: 1,
};

describe("profileViewModel", () => {
  it("reads counts, including zero, and an https avatar without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(profileViewModel(DUMP)).toEqual({
      empty: false,
      title: "Alice",
      handle: "alice.bsky.social",
      avatarUrl:
        "https://cdn.bsky.app/img/avatar/plain/did:plc:example/avatar.jpg",
      stats: [
        { label: "Followers", value: 1200 },
        { label: "Follows", value: 30 },
        { label: "Posts", value: 0 },
      ],
    });
    expect(
      profileViewModel({
        profile: { handle: "alice.bsky.social", followersCount: 0 },
      }).stats,
    ).toEqual([{ label: "Followers", value: 0 }]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent counts or render a non-https avatar", () => {
    expect(
      profileViewModel({
        profile: {
          handle: "alice.bsky.social",
          avatar: "http://cdn.example/avatar.jpg",
        },
      }),
    ).toEqual({
      empty: false,
      title: "alice.bsky.social",
      handle: "alice.bsky.social",
      stats: [],
    });
    expect(profileViewModel({ posts: [] })).toEqual({
      empty: true,
      title: NO_PROFILE,
      stats: [],
    });
  });
});
