import { describe, expect, it } from "vitest";
import {
  codeforcesContests,
  codeforcesRating,
  parseCodeforcesContests,
  parseCodeforcesUserInfo,
} from "./payload.js";

const USER_INFO = {
  status: "OK",
  result: [
    {
      handle: " tourist ",
      rating: 3783,
      maxRating: 3979,
      rank: "legendary grandmaster",
      maxRank: "legendary grandmaster",
      extra: true,
    },
  ],
};

describe("codeforces payload", () => {
  it("parses user.info and drops extra keys without inventing a rating", () => {
    expect(parseCodeforcesUserInfo(USER_INFO)).toEqual({
      handle: "tourist",
      rating: 3783,
      maxRating: 3979,
      rank: "legendary grandmaster",
      maxRank: "legendary grandmaster",
    });
    expect(
      parseCodeforcesUserInfo({
        status: "OK",
        result: [{ handle: "newbie", rating: 0, rank: "   " }],
      }),
    ).toEqual({ handle: "newbie", rating: 0 });
    expect(
      parseCodeforcesUserInfo({
        status: "OK",
        result: [{ handle: "unrated", maxRating: null, rank: null }],
      }),
    ).toEqual({ handle: "unrated" });
    expect(
      parseCodeforcesUserInfo({
        status: "OK",
        result: [{ handle: "unrated" }],
      })?.rating,
    ).toBeUndefined();
  });

  it("treats a failed or empty user.info as an empty identity", () => {
    expect(parseCodeforcesUserInfo(null)).toBeNull();
    expect(parseCodeforcesUserInfo({ status: "OK", result: [] })).toBeNull();
    expect(
      parseCodeforcesUserInfo({
        status: "FAILED",
        comment: "handles: User with handle x not found",
      }),
    ).toBeNull();
    expect(
      parseCodeforcesUserInfo({ status: "OK", result: [{ rating: 1 }] }),
    ).toBeNull();
  });

  it("parses contests, keeps rank 0 and newRating 0, and skips blank names", () => {
    expect(
      parseCodeforcesContests({
        status: "OK",
        result: [
          {
            contestId: 7,
            contestName: " Round 7 ",
            rank: 0,
            newRating: 0,
            ratingUpdateTimeSeconds: 1_710_000_000,
            extra: true,
          },
          {
            contestId: 7,
            contestName: "Round 7 later",
            rank: 2,
            newRating: 12,
            ratingUpdateTimeSeconds: 1_720_000_000,
          },
          { contestId: 8, contestName: "   ", ratingUpdateTimeSeconds: 1 },
          {
            contestId: 9,
            contestName: "Zero",
            rank: 0,
            newRating: 0,
            ratingUpdateTimeSeconds: 3,
          },
        ],
      }),
    ).toEqual([
      {
        contestId: 7,
        contestName: "Round 7 later",
        rank: 2,
        newRating: 12,
        ratingUpdateTimeSeconds: 1_720_000_000,
      },
      {
        contestId: 9,
        contestName: "Zero",
        rank: 0,
        newRating: 0,
        ratingUpdateTimeSeconds: 3,
      },
    ]);
    expect(parseCodeforcesContests({ status: "OK", result: [] })).toEqual([]);
    expect(
      parseCodeforcesContests({ status: "FAILED", result: [] }),
    ).toBeNull();
  });

  it("selects a dump for widgets and does not invent omitted numbers", () => {
    const dump = {
      user: { handle: "tourist", rating: 0, rank: "newbie", extra: true },
      contests: [
        {
          contestId: 1,
          contestName: "Round 1",
          rank: 1,
          ratingUpdateTimeSeconds: 10,
          extra: true,
        },
      ],
      unexpected: 1,
    };
    expect(codeforcesRating(dump)).toEqual({
      handle: "tourist",
      rating: 0,
      rank: "newbie",
    });
    expect(codeforcesRating({ user: { handle: "unrated" } })?.rating).toBe(
      undefined,
    );
    expect(codeforcesRating({ contests: [] })).toBeNull();
    expect(codeforcesContests(dump)).toEqual([
      {
        contestId: 1,
        contestName: "Round 1",
        rank: 1,
        ratingUpdateTimeSeconds: 10,
      },
    ]);
    expect(codeforcesContests({ user: { handle: "tourist" } })).toEqual([]);
  });
});
