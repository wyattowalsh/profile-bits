import { describe, expect, it } from "vitest";
import { parsePubdevDump, pubdevScore, pubdevStat } from "./payload.js";

describe("pubdev payload", () => {
  it("reads the package and the granted score percent", () => {
    const dump = parsePubdevDump({
      name: "http",
      detail: {
        name: "http",
        latest: {
          version: "1.2.0",
          pubspec: { description: " HTTP client ", extra: true },
        },
      },
      score: { grantedPoints: 80, maxPoints: 100, likeCount: 5 },
    });
    expect(dump).toEqual({
      name: "http",
      version: "1.2.0",
      description: "HTTP client",
      score: 80,
    });
    expect(pubdevScore(dump)).toEqual({ name: "http", score: 80 });
    expect(pubdevStat(dump)?.description).toBe("HTTP client");
  });

  it("keeps a zero score and omits a score that has no max", () => {
    const zero = parsePubdevDump({
      name: "http",
      detail: { name: "http", latest: { version: "1.0.0" } },
      score: { grantedPoints: 0, maxPoints: 100 },
    });
    expect(zero?.score).toBe(0);
    expect(pubdevScore(zero)?.score).toBe(0);
    const omitted = parsePubdevDump({
      name: "http",
      detail: { name: "http" },
      score: { likeCount: 5 },
    });
    expect(omitted?.score).toBeUndefined();
    expect(pubdevScore(omitted)).toBeNull();
    expect(pubdevStat(omitted)?.stats).toEqual([
      { label: "Package", value: "http" },
    ]);
  });

  it("rejects a different package name and a non-object score", () => {
    expect(
      parsePubdevDump({
        name: "http",
        detail: { name: "other" },
        score: {},
      }),
    ).toBeNull();
    expect(
      parsePubdevDump({
        name: "http",
        detail: { name: "http" },
        score: [],
      }),
    ).toBeNull();
  });
});
