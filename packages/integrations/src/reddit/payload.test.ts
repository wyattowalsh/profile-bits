import { describe, expect, it } from "vitest";
import {
  parseRedditDump,
  postRecord,
  postsFromList,
  postsFromSubmitted,
  postsIncludedInAbout,
} from "./payload.js";

describe("reddit payload", () => {
  it("treats a missing posts key as absent and an empty array as present", () => {
    expect(postsIncludedInAbout({ data: { name: "spez" } })).toBeNull();
    expect(postsIncludedInAbout({ data: { posts: [] } })).toEqual([]);
    expect(
      postsIncludedInAbout({
        posts: [{ title: "Top" }],
        data: { posts: [{ title: "Nested" }] },
      }),
    ).toEqual([{ title: "Top" }]);
  });

  it("unwraps listing children and keeps extra post keys", () => {
    const posts = postsFromSubmitted({
      kind: "Listing",
      data: {
        children: [
          { kind: "t3", data: { title: "Hello", score: 0, extra: true } },
          { kind: "t3", data: { score: 4 } },
          { title: "Flat" },
        ],
      },
    });
    expect(posts.map((post) => post.title)).toEqual(["Hello", "Flat"]);
    expect(posts[0]?.extra).toBe(true);
    expect(posts[0]?.score).toBe(0);
    expect(postsFromList([{ data: { title: "" } }, "nope"])).toEqual([]);
    expect(postRecord({ title: "Flat", extra: 1 })?.extra).toBe(1);
  });

  it("requires about.data.name and copies the posts array", () => {
    const about = { kind: "t2", data: { name: "spez", extra: true } };
    const dump = parseRedditDump({
      about,
      posts: [{ title: "Hello", extra: true }],
    });
    expect(dump?.about).toBe(about);
    expect(dump?.posts[0]?.extra).toBe(true);
    expect(parseRedditDump({ about: { data: {} }, posts: [] })).toBeNull();
    expect(parseRedditDump({ about: null, posts: [] })).toBeNull();
  });
});
