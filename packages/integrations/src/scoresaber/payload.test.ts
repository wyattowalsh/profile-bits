import { describe, expect, it } from "vitest";
import {
  parseScoresaberPlayer,
  parseScoresaberScores,
  scoresaberPlayer,
  scoresaberScores,
} from "./payload.js";

describe("scoresaber payload", () => {
  it("parses a player and keeps rank 0 without inventing pp", () => {
    expect(
      parseScoresaberPlayer({
        id: "123",
        name: " Beet ",
        pp: 100.5,
        rank: 0,
        countryRank: 2,
        country: "US",
        extra: true,
      }),
    ).toEqual({
      id: "123",
      name: "Beet",
      pp: 100.5,
      rank: 0,
      countryRank: 2,
      country: "US",
    });
    expect(parseScoresaberPlayer({ id: 7, name: "   " })).toEqual({ id: "7" });
    expect(parseScoresaberPlayer({ id: "8", pp: null })?.pp).toBeUndefined();
  });

  it("treats a missing id as an empty identity", () => {
    expect(parseScoresaberPlayer(null)).toBeNull();
    expect(parseScoresaberPlayer({})).toBeNull();
    expect(parseScoresaberPlayer({ name: "x" })).toBeNull();
  });

  it("parses scores and keeps pp 0", () => {
    expect(
      parseScoresaberScores({
        playerScores: [
          {
            score: { pp: 0, rank: 1, extra: true },
            leaderboard: { songName: " Song ", songAuthorName: " Artist " },
          },
          { score: { pp: 1 }, leaderboard: { songName: "   " } },
          { score: { pp: 2 }, leaderboard: {} },
        ],
      }),
    ).toEqual([{ song: "Song", author: "Artist", pp: 0, rank: 1 }]);
    expect(parseScoresaberScores({ playerScores: [] })).toEqual([]);
    expect(parseScoresaberScores({})).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      scoresaberPlayer({ player: { id: "1", rank: 4 }, scores: [] }),
    ).toEqual({ id: "1", rank: 4 });
    expect(scoresaberPlayer({ scores: [] })).toBeNull();
    expect(
      scoresaberScores({ scores: [{ song: "Song", pp: 0 }] })[0]?.rank,
    ).toBeUndefined();
    expect(scoresaberScores({ player: { id: "1" } })).toEqual([]);
  });
});
