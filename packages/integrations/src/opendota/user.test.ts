import { describe, expect, it } from "vitest";
import { normalizeOpendotaId } from "./user.js";

describe("opendota id", () => {
  it("trims a numeric steam32 account id", () => {
    expect(normalizeOpendotaId(" 86745912 ")).toBe("86745912");
    expect(normalizeOpendotaId("0")).toBe("0");
    expect(normalizeOpendotaId("1".repeat(12))).toBe("1".repeat(12));
  });

  it("rejects an empty identity, a URL, and a non-numeric id", () => {
    expect(normalizeOpendotaId("")).toBeUndefined();
    expect(normalizeOpendotaId("   ")).toBeUndefined();
    expect(normalizeOpendotaId("abc")).toBeUndefined();
    expect(normalizeOpendotaId("12/34")).toBeUndefined();
    expect(normalizeOpendotaId("../admin")).toBeUndefined();
    expect(normalizeOpendotaId("https://evil.example/pwn")).toBeUndefined();
    expect(normalizeOpendotaId("1".repeat(13))).toBeUndefined();
  });
});
