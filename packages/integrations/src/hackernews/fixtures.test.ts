import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";

describe("hackernews fixtures", () => {
  it("keeps extra keys on the user, story, and comment fixtures", () => {
    const user = loadFixture("user.json") as Record<string, unknown>;
    const story = loadFixture("story.json") as Record<string, unknown>;
    const comment = loadFixture("comment.json") as Record<string, unknown>;
    expect(user.id).toBe("pg");
    expect(user.karma).toBe(155000);
    expect(user.extra_user_key).toBe("keep-user");
    expect(user.submitted).toEqual([101, 102, 103, 104, 105, 106]);
    expect(story.type).toBe("story");
    expect(story.extra_story_key).toBe("keep-story");
    expect(comment.type).toBe("comment");
    expect(comment.extra_comment_key).toBe("keep-comment");
  });
});
