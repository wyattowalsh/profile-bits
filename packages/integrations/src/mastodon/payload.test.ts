import { describe, expect, it } from "vitest";
import {
  mastodonPosts,
  mastodonProfile,
  parseMastodonAccount,
  parseMastodonPosts,
} from "./payload.js";

describe("mastodon payload", () => {
  it("parses a profile and strips status html without inventing counts", () => {
    expect(
      parseMastodonAccount({
        id: "1",
        username: "Gargron",
        acct: "Gargron",
        display_name: " Eugen ",
        avatar: "https://cdn.example/a.png",
        followers_count: 0,
        extra: true,
      }),
    ).toEqual({
      id: "1",
      name: "Eugen",
      handle: "Gargron",
      username: "Gargron",
      displayName: "Eugen",
      avatar: "https://cdn.example/a.png",
      followersCount: 0,
    });
    const quiet = parseMastodonAccount({
      id: "2",
      username: "ada",
      acct: "ada",
      display_name: "",
      avatar: "http://cdn.example/a.png",
    });
    expect(quiet).toEqual({
      id: "2",
      name: "ada",
      handle: "ada",
      username: "ada",
    });
    expect(quiet?.followersCount).toBeUndefined();
    expect(quiet?.avatar).toBeUndefined();
    expect(
      parseMastodonPosts([
        { id: "9", content: "<p>Hello<br>there</p>", created_at: "2026-03-01" },
        { id: "8", content: "<p> </p>" },
      ]),
    ).toEqual([{ label: "Hello there", time: "2026-03-01" }]);
  });

  it("treats a missing account as an empty identity and keeps a quiet feed", () => {
    expect(parseMastodonAccount({ username: "ada" })).toBeNull();
    expect(parseMastodonPosts([])).toEqual([]);
    expect(parseMastodonPosts({ error: "gone" })).toBeNull();
    expect(mastodonProfile({ posts: [] })).toBeNull();
    expect(mastodonPosts({ profile: { name: "Ada", handle: "ada" } })).toEqual(
      [],
    );
  });
});
