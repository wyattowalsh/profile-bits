import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";
import {
  parseDevtoArticle,
  parseDevtoArticles,
  parseDevtoUser,
} from "./payload.js";

describe("devto payload", () => {
  it("parses the user fixture and drops extra keys", () => {
    const user = parseDevtoUser(loadFixture("user.json"));
    expect(user).toEqual({
      id: 10,
      username: "ben",
      name: "Ben Halpern",
    });
  });

  it("treats null, a missing username, and a blank username as an empty identity", () => {
    expect(parseDevtoUser(null)).toBeNull();
    expect(parseDevtoUser([])).toBeNull();
    expect(parseDevtoUser({ id: 10, name: "Ben" })).toBeNull();
    expect(parseDevtoUser({ username: "  " })).toBeNull();
    expect(parseDevtoUser({ username: "ben" })).toEqual({ username: "ben" });
  });

  it("keeps public reactions, including zero, and ignores positive_reactions_count", () => {
    expect(parseDevtoArticle(loadFixture("article.json"))).toEqual({
      id: 1,
      title: "Hello Dev",
      url: "https://dev.to/ben/hello-dev",
      reactions: 12,
    });
    expect(
      parseDevtoArticle({
        id: 2,
        title: "Zero",
        public_reactions_count: 0,
      }),
    ).toEqual({ id: 2, title: "Zero", reactions: 0 });
    expect(
      parseDevtoArticle({
        id: 4,
        title: "Positive only",
        positive_reactions_count: 9,
      }),
    ).toEqual({ id: 4, title: "Positive only" });
    expect(parseDevtoArticle({ id: 3, title: "   " })).toBeNull();
    expect(parseDevtoArticle(null)).toBeNull();
  });

  it("caps articles at five and skips blank titles", () => {
    expect(parseDevtoArticles(loadFixture("articles.json"))).toEqual([
      {
        id: 1,
        title: "Hello Dev",
        url: "https://dev.to/ben/hello-dev",
        reactions: 12,
      },
      { id: 2, title: "Zero", reactions: 0 },
      { id: 4, title: "Positive only" },
      { id: 5, title: "Fourth", reactions: 4 },
      { id: 6, title: "Fifth", reactions: 5 },
    ]);
    expect(parseDevtoArticles({ error: "nope" })).toBeNull();
    expect(parseDevtoArticles([null, "x", {}])).toEqual([]);
  });
});
