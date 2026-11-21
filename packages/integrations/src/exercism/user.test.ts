import { describe, expect, it } from "vitest";
import { normalizeExercismUser } from "./user.js";

describe("exercism user", () => {
  it("trims a handle", () => {
    expect(normalizeExercismUser(" iHiD ")).toBe("iHiD");
    expect(normalizeExercismUser("a_b-c")).toBe("a_b-c");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeExercismUser("")).toBeUndefined();
    expect(normalizeExercismUser("   ")).toBeUndefined();
    expect(normalizeExercismUser("https://evil.example")).toBeUndefined();
    expect(normalizeExercismUser("a/b")).toBeUndefined();
  });
});
