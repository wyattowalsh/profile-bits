import { describe, expect, it } from "vitest";
import { normalizeHexpmPackage } from "./package.js";

describe("hexpm package", () => {
  it("trims a valid identity", () => {
    expect(normalizeHexpmPackage(" phoenix ")).toBe(
      "phoenix",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeHexpmPackage("")).toBeUndefined();
    expect(normalizeHexpmPackage("   ")).toBeUndefined();
    expect(normalizeHexpmPackage("Phoenix")).toBeUndefined();
    expect(normalizeHexpmPackage("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeHexpmPackage("../admin")).toBeUndefined();
    expect(normalizeHexpmPackage("has space")).toBeUndefined();
  });
});
