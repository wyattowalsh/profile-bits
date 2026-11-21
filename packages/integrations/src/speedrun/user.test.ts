import { describe, expect, it } from "vitest";
import { normalizeSpeedrunUser } from "./user.js";

describe("speedrun user", () => {
  it("trims a username", () => {
    expect(normalizeSpeedrunUser(" zelda ")).toBe("zelda");
    expect(normalizeSpeedrunUser("a_b-c")).toBe("a_b-c");
  });

  it("rejects an empty identity and a URL", () => {
    expect(normalizeSpeedrunUser("")).toBeUndefined();
    expect(normalizeSpeedrunUser("   ")).toBeUndefined();
    expect(normalizeSpeedrunUser("has space")).toBeUndefined();
    expect(normalizeSpeedrunUser("https://evil.example")).toBeUndefined();
    expect(normalizeSpeedrunUser("../admin")).toBeUndefined();
  });
});
