import { describe, expect, it } from "vitest";
import { normalizeKitsuUser } from "./user.js";

describe("kitsu user", () => {
  it("trims a username", () => {
    expect(normalizeKitsuUser(" josh ")).toBe("josh");
    expect(normalizeKitsuUser("a_b-c")).toBe("a_b-c");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeKitsuUser("")).toBeUndefined();
    expect(normalizeKitsuUser("   ")).toBeUndefined();
    expect(normalizeKitsuUser("https://evil.example")).toBeUndefined();
    expect(normalizeKitsuUser("a/b")).toBeUndefined();
  });
});
