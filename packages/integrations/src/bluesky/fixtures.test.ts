import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";

describe("bluesky fixtures", () => {
  it("keeps extra keys on the profile, feed, and reply fixtures", () => {
    const profile = loadFixture("profile.json") as Record<string, unknown>;
    const feed = loadFixture("feed.json") as Record<string, unknown>;
    const reply = loadFixture("reply.json") as Record<string, unknown>;
    expect(profile.handle).toBe("alice.bsky.social");
    expect(profile.postsCount).toBe(0);
    expect(profile.extra_profile_key).toBe("keep-profile");
    expect(feed.extra_feed_key).toBe("keep-feed");
    expect(Array.isArray(feed.feed)).toBe(true);
    expect(reply.extra_reply_key).toBe("keep-reply");
  });
});
