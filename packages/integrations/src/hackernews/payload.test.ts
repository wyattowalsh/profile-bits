import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";
import { parseHackernewsStory, parseHackernewsUser } from "./payload.js";

describe("hackernews payload", () => {
  it("parses the user fixture and drops extra keys", () => {
    const user = parseHackernewsUser(loadFixture("user.json"));
    expect(user).toEqual({
      id: "pg",
      karma: 155000,
      submitted: [101, 102, 103, 104, 105, 106],
    });
  });

  it("treats null and a missing id as an empty user", () => {
    expect(parseHackernewsUser(null)).toBeNull();
    expect(parseHackernewsUser({ karma: 1 })).toBeNull();
  });

  it("keeps stories, including score 0, and skips comments and dead items", () => {
    const story = parseHackernewsStory(loadFixture("story.json"));
    expect(story).toEqual({
      id: 101,
      title: "Launch HN",
      by: "pg",
      url: "https://news.ycombinator.com/item?id=101",
      score: 42,
    });
    expect(
      parseHackernewsStory({ id: 7, type: "story", title: "Ask HN", score: 0 }),
    ).toEqual({ id: 7, title: "Ask HN", score: 0 });
    expect(parseHackernewsStory(loadFixture("comment.json"))).toBeNull();
    expect(
      parseHackernewsStory({
        id: 8,
        type: "story",
        title: "Gone",
        dead: true,
      }),
    ).toBeNull();
    expect(parseHackernewsStory(null)).toBeNull();
  });
});
