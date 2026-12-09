import { describe, expect, it } from "vitest";
import { normalizePackagistPackage } from "./package.js";

describe("packagist package", () => {
  it("trims a valid identity", () => {
    expect(normalizePackagistPackage(" monolog/monolog ")).toBe(
      "monolog/monolog",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizePackagistPackage("")).toBeUndefined();
    expect(normalizePackagistPackage("   ")).toBeUndefined();
    expect(normalizePackagistPackage("monolog")).toBeUndefined();
    expect(
      normalizePackagistPackage("https://evil.example/pwn"),
    ).toBeUndefined();
    expect(normalizePackagistPackage("../admin")).toBeUndefined();
    expect(normalizePackagistPackage("has space")).toBeUndefined();
  });
});
