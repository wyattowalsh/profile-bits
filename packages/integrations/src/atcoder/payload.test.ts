import { describe, expect, it } from "vitest";
import {
  atcoderHistory,
  atcoderRating,
  parseAtcoderHistory,
} from "./payload.js";

describe("atcoder payload", () => {
  it("keeps NewRating 0 and omits entries that leave it out", () => {
    expect(
      parseAtcoderHistory([
        { ContestName: " ABC ", NewRating: 0, IsRated: true },
        { ContestName: "ARC" },
        { NewRating: 1500 },
        null,
      ]),
    ).toEqual([
      { contestName: "ABC", newRating: 0 },
      { contestName: "ARC" },
      { newRating: 1500 },
    ]);
    expect(parseAtcoderHistory({})).toBeNull();
    expect(parseAtcoderHistory([])).toEqual([]);
  });

  it("uses the latest present NewRating and skips missing history points", () => {
    const dump = {
      user: "tourist",
      history: [
        { contestName: "ABC", newRating: 0 },
        { contestName: "ARC" },
        { newRating: 1500 },
      ],
    };
    expect(atcoderRating(dump)).toBe(1500);
    expect(atcoderHistory(dump)).toEqual([0, 1500]);
    expect(atcoderRating({ user: "tourist", history: [{ contestName: "ARC" }] })).toBe(
      undefined,
    );
    expect(
      atcoderHistory({ user: "newbie", history: [{ newRating: 0 }] }),
    ).toEqual([0]);
    expect(atcoderRating({ user: "newbie", history: [{ newRating: 0 }] })).toBe(
      0,
    );
  });
});
