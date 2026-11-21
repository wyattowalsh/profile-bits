import { describe, expect, it } from "vitest";
import { normalizeScoresaberId } from "./user.js";

describe("scoresaber id", () => {
  it("trims a numeric player id", () => {
    expect(normalizeScoresaberId(" 123 ")).toBe("123");
    expect(normalizeScoresaberId("0")).toBe("0");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeScoresaberId("")).toBeUndefined();
    expect(normalizeScoresaberId("   ")).toBeUndefined();
    expect(normalizeScoresaberId("abc")).toBeUndefined();
    expect(normalizeScoresaberId("https://evil.example")).toBeUndefined();
    expect(normalizeScoresaberId("1".repeat(21))).toBeUndefined();
  });
});
