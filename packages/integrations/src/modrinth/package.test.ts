import { describe, expect, it } from "vitest";
import { normalizeModrinthPackage } from "./package.js";

describe("modrinth package", () => {
  it("trims a valid identity", () => {
    expect(normalizeModrinthPackage(" sodium ")).toBe("sodium");
  });

  it("rejects an empty identity, a URL, and a path", () => {
    expect(normalizeModrinthPackage("")).toBeUndefined();
    expect(normalizeModrinthPackage("   ")).toBeUndefined();
    expect(normalizeModrinthPackage("../evil")).toBeUndefined();
    expect(
      normalizeModrinthPackage("https://evil.example/pwn"),
    ).toBeUndefined();
    expect(normalizeModrinthPackage("../admin")).toBeUndefined();
    expect(normalizeModrinthPackage("has space")).toBeUndefined();
  });
});
