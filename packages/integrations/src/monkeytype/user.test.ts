import { describe, expect, it } from "vitest";
import { normalizeMonkeytypeUser } from "./user.js";

describe("monkeytype user", () => {
  it("trims a username", () => {
    expect(normalizeMonkeytypeUser(" typer ")).toBe("typer");
    expect(normalizeMonkeytypeUser("a.b_c-d")).toBe("a.b_c-d");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeMonkeytypeUser("")).toBeUndefined();
    expect(normalizeMonkeytypeUser("   ")).toBeUndefined();
    expect(normalizeMonkeytypeUser("https://evil.example")).toBeUndefined();
    expect(normalizeMonkeytypeUser("a/b")).toBeUndefined();
  });
});
