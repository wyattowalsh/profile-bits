import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";

describe("reddit fixtures", () => {
  it("about.json has karma and no posts array", () => {
    const about = loadFixture("about.json") as {
      data: Record<string, unknown>;
      posts?: unknown;
    };
    expect(about.data.name).toBe("spez");
    expect(about.data.comment_karma).toBe(0);
    expect(about.data.extra).toBe(true);
    expect(about.posts).toBeUndefined();
    expect(about.data.posts).toBeUndefined();
  });

  it("submitted.json is a listing of posts", () => {
    const submitted = loadFixture("submitted.json") as {
      data: { children: { data: Record<string, unknown> }[] };
    };
    expect(submitted.data.children[0]?.data.title).toBe("Hello profile-bits");
    expect(submitted.data.children[0]?.data.extra).toBe(true);
    expect(submitted.data.children[1]?.data.score).toBe(0);
  });
});
