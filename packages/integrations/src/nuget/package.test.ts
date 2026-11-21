import { describe, expect, it } from "vitest";
import { normalizeNugetPackage } from "./package.js";

describe("nuget package", () => {
  it("trims a valid identity", () => {
    expect(normalizeNugetPackage(" Newtonsoft.Json ")).toBe(
      "Newtonsoft.Json",
    );
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeNugetPackage("")).toBeUndefined();
    expect(normalizeNugetPackage("   ")).toBeUndefined();
    expect(normalizeNugetPackage("../evil")).toBeUndefined();
    expect(normalizeNugetPackage("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeNugetPackage("../admin")).toBeUndefined();
    expect(normalizeNugetPackage("has space")).toBeUndefined();
  });
});
