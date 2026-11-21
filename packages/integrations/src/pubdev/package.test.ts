import { describe, expect, it } from "vitest";
import { normalizePubdevPackage } from "./package.js";

describe("pubdev package", () => {
  it("trims a valid identity", () => {
    expect(normalizePubdevPackage(" http ")).toBe(
      "http",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizePubdevPackage("")).toBeUndefined();
    expect(normalizePubdevPackage("   ")).toBeUndefined();
    expect(normalizePubdevPackage("Phoenix")).toBeUndefined();
    expect(normalizePubdevPackage("https://evil.example/pwn")).toBeUndefined();
    expect(normalizePubdevPackage("../admin")).toBeUndefined();
    expect(normalizePubdevPackage("has space")).toBeUndefined();
  });
});
