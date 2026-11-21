import { describe, expect, it } from "vitest";
import { normalizeRubygemsPackage } from "./package.js";

describe("rubygems package", () => {
  it("trims a valid identity", () => {
    expect(normalizeRubygemsPackage(" rails ")).toBe(
      "rails",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeRubygemsPackage("")).toBeUndefined();
    expect(normalizeRubygemsPackage("   ")).toBeUndefined();
    expect(normalizeRubygemsPackage("../evil")).toBeUndefined();
    expect(normalizeRubygemsPackage("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeRubygemsPackage("../admin")).toBeUndefined();
    expect(normalizeRubygemsPackage("has space")).toBeUndefined();
  });
});
