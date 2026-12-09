import { describe, expect, it } from "vitest";
import {
  codebergRepos,
  codebergStars,
  parseCodebergRepos,
  parseCodebergUser,
} from "./payload.js";

describe("codeberg payload", () => {
  it("keeps zero stars and omits a missing repository star count", () => {
    expect(
      parseCodebergUser({ login: " ada ", starred_repos_count: 0 }),
    ).toEqual({
      login: "ada",
      stars: 0,
    });
    expect(
      parseCodebergUser({ login: "ada", starred_repos_count: null }),
    ).toEqual({ login: "ada" });
    expect(
      parseCodebergRepos([
        { name: " repo ", stars_count: 0 },
        { name: "plain" },
        { stars_count: 3 },
      ]),
    ).toEqual([
      { title: "repo", meta: "0 stars", stars: 0 },
      { title: "plain" },
    ]);
    expect(codebergStars({ stars: 0 })).toBe(0);
    expect(codebergStars({ login: "ada" })).toBeUndefined();
    expect(codebergRepos({ repos: [{ title: "plain" }] })).toEqual([
      { title: "plain" },
    ]);
  });

  it("treats a missing login as an empty identity", () => {
    expect(parseCodebergUser({ starred_repos_count: 1 })).toBeNull();
    expect(parseCodebergRepos({ message: "nope" })).toBeNull();
  });
});
