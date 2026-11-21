import { describe, expect, it } from "vitest";
import { normalizeCodeforcesUser } from "./user.js";

describe("codeforces user", () => {
  it("trims a handle and keeps dots, underscores, and hyphens", () => {
    expect(normalizeCodeforcesUser(" tourist ")).toBe("tourist");
    expect(normalizeCodeforcesUser("a")).toBe("a");
    expect(normalizeCodeforcesUser("user.name")).toBe("user.name");
    expect(normalizeCodeforcesUser("a_b-c")).toBe("a_b-c");
    expect(normalizeCodeforcesUser("a".repeat(24))).toBe("a".repeat(24));
  });

  it("rejects an empty identity, a URL, and an overlong handle", () => {
    expect(normalizeCodeforcesUser("")).toBeUndefined();
    expect(normalizeCodeforcesUser("   ")).toBeUndefined();
    expect(normalizeCodeforcesUser("has space")).toBeUndefined();
    expect(normalizeCodeforcesUser("a/b")).toBeUndefined();
    expect(normalizeCodeforcesUser("../admin")).toBeUndefined();
    expect(normalizeCodeforcesUser("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeCodeforcesUser("a".repeat(25))).toBeUndefined();
    expect(normalizeCodeforcesUser("турист")).toBeUndefined();
  });
});
