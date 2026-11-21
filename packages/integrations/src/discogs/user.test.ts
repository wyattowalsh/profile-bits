import { describe, expect, it } from "vitest";
import { normalizeDiscogsId } from "./user.js";

describe("discogs id", () => {
  it("trims a username", () => {
    expect(normalizeDiscogsId(" collector ")).toBe("collector");
    expect(normalizeDiscogsId("a_b-c")).toBe("a_b-c");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeDiscogsId("")).toBeUndefined();
    expect(normalizeDiscogsId("   ")).toBeUndefined();
    expect(normalizeDiscogsId("https://evil.example")).toBeUndefined();
    expect(normalizeDiscogsId("a/b")).toBeUndefined();
  });
});
