import { describe, expect, it, vi } from "vitest";
import { karmaRows, redditPosts } from "./select-dump.js";

const DUMP = {
  about: {
    kind: "t2",
    data: {
      name: "spez",
      link_karma: 100,
      comment_karma: 0,
      total_karma: 100,
      extra: true,
    },
  },
  posts: [
    {
      title: "Hello profile-bits",
      score: 12,
      subreddit: "programming",
      extra: true,
    },
    { title: "Second", score: 0, subreddit: "test" },
    { title: "Bare" },
    { score: 9 },
  ],
  unexpected: { keep: 1 },
};

describe("reddit select-dump", () => {
  it("reads karma, including zero, and ignores omitted keys", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(karmaRows(DUMP)).toEqual([
      { label: "Link", value: 100 },
      { label: "Comment", value: 0 },
      { label: "Total", value: 100 },
    ]);
    expect(
      karmaRows({
        about: { data: { name: "spez", total_karma: 0 } },
        extra: 1,
      }),
    ).toEqual([{ label: "Total", value: 0 }]);
    expect(karmaRows({ about: { data: { name: "spez" } } })).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("reads the posts array and renders an empty list when it is missing", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(redditPosts(DUMP)).toEqual([
      { title: "Hello profile-bits", meta: "r/programming · 12" },
      { title: "Second", meta: "r/test · 0" },
      { title: "Bare" },
    ]);
    expect(
      redditPosts({ about: { data: { name: "spez" } }, posts: [] }),
    ).toEqual([]);
    expect(
      redditPosts({ about: { data: { name: "spez", link_karma: 1 } } }),
    ).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
