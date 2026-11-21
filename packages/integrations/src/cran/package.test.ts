import { describe, expect, it } from "vitest";
import { normalizeCranPackage } from "./package.js";

describe("cran package", () => {
  it("trims a valid identity", () => {
    expect(normalizeCranPackage(" ggplot2 ")).toBe(
      "ggplot2",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeCranPackage("")).toBeUndefined();
    expect(normalizeCranPackage("   ")).toBeUndefined();
    expect(normalizeCranPackage("../evil")).toBeUndefined();
    expect(normalizeCranPackage("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeCranPackage("../admin")).toBeUndefined();
    expect(normalizeCranPackage("has space")).toBeUndefined();
  });
});
