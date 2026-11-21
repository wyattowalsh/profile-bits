import { describe, expect, it, vi } from "vitest";
import {
  codewarsHonor,
  codewarsKata,
  codewarsRankPercent,
  codewarsRankRating,
  KATA_LIST_LIMIT,
} from "./select-dump.js";

const DUMP = {
  username: "some_user",
  honor: 544,
  ranks: {
    overall: { rank: -3, name: "3 kyu", score: 2116 },
    languages: {
      ruby: { rank: -4, name: "4 kyu", score: 1005 },
      javascript: { rank: -3, name: "3 kyu", score: 1819 },
      coffeescript: { rank: -4, name: "4 kyu", score: 870 },
    },
  },
  unexpected: 1,
};

describe("codewars select-dump", () => {
  it("reads honor and kata without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(codewarsHonor(DUMP)).toEqual({ honor: 544, ring: 33 });
    expect(codewarsKata(DUMP)).toEqual({
      rating: 3,
      items: [
        { title: "javascript", meta: "3 kyu" },
        { title: "ruby", meta: "4 kyu" },
        { title: "coffeescript", meta: "4 kyu" },
      ],
    });
    expect(codewarsRankPercent(-8)).toBe(0);
    expect(codewarsRankPercent(8)).toBe(100);
    expect(codewarsRankRating(-8)).toBe(0);
    expect(codewarsRankRating(8)).toBe(8);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps honor 0 and does not invent a ring", () => {
    expect(codewarsHonor({ honor: 0, extra: true })).toEqual({ honor: 0 });
    expect(codewarsHonor({ username: "some_user" })).toBeNull();
    expect(codewarsHonor({ honor: "544" })).toBeNull();
  });

  it("caps language rows and omits a missing overall rating", () => {
    const languages: Record<string, unknown> = {};
    for (let index = 0; index < KATA_LIST_LIMIT + 2; index += 1) {
      languages[`lang${String(index)}`] = {
        name: `${String(index)} kyu`,
        score: index,
      };
    }
    languages[""] = { name: "skip", score: 99 };
    languages.blank = "nope";
    const kata = codewarsKata({ ranks: { languages }, extra: 1 });
    expect(kata?.rating).toBeUndefined();
    expect(kata?.items.map((item) => item.title)).toEqual([
      "lang5",
      "lang4",
      "lang3",
      "lang2",
    ]);
  });

  it("returns null when ranks are missing", () => {
    expect(codewarsKata({ username: "some_user", honor: 1 })).toBeNull();
    expect(codewarsKata({ ranks: { overall: { rank: 0 } } })).toBeNull();
  });
});
