import { describe, expect, it } from "vitest";
import {
  opendotaHeroes,
  opendotaPlayer,
  parseOpendotaHeroes,
  parseOpendotaPlayer,
} from "./payload.js";

describe("opendota payload", () => {
  it("parses a player and keeps a zero rank without inventing an estimate", () => {
    expect(
      parseOpendotaPlayer({
        profile: {
          account_id: 86745912,
          personaname: " Arteezy ",
          name: "other",
          extra: true,
        },
        rank_tier: 0,
        leaderboard_rank: 12,
        mmr_estimate: { estimate: 5000, extra: true },
        extra: true,
      }),
    ).toEqual({
      id: "86745912",
      name: "Arteezy",
      rankTier: 0,
      leaderboardRank: 12,
      estimate: 5000,
    });
    expect(
      parseOpendotaPlayer({
        profile: { account_id: 1, personaname: "   " },
      }),
    ).toEqual({ id: "1" });
    expect(
      parseOpendotaPlayer({
        profile: { account_id: 2 },
        rank_tier: null,
        mmr_estimate: {},
      })?.estimate,
    ).toBeUndefined();
  });

  it("treats a missing profile as an empty identity", () => {
    expect(parseOpendotaPlayer(null)).toBeNull();
    expect(parseOpendotaPlayer({})).toBeNull();
    expect(parseOpendotaPlayer({ profile: {} })).toBeNull();
    expect(parseOpendotaPlayer({ error: "not found" })).toBeNull();
  });

  it("parses heroes, keeps win 0, and skips blank rows", () => {
    expect(
      parseOpendotaHeroes([
        { hero_id: 1, localized_name: " Anti-Mage ", games: 10, win: 0 },
        { hero_id: 0, games: 3 },
        { games: 4 },
        { hero_id: 2, games: 3 },
      ]),
    ).toEqual([
      { heroId: 1, name: "Anti-Mage", games: 10, win: 0 },
      { heroId: 2, games: 3 },
    ]);
    expect(parseOpendotaHeroes([])).toEqual([]);
    expect(parseOpendotaHeroes({ heroes: [] })).toBeNull();
  });

  it("reads a normalized dump without inventing omitted fields", () => {
    expect(
      opendotaPlayer({
        player: { id: "9", name: "nine", rankTier: 80 },
        heroes: [],
      }),
    ).toEqual({ id: "9", name: "nine", rankTier: 80 });
    expect(opendotaPlayer({ heroes: [] })).toBeNull();
    expect(
      opendotaHeroes({
        player: { id: "9" },
        heroes: [{ heroId: 4, games: 0 }],
      }),
    ).toEqual([{ heroId: 4, games: 0 }]);
    expect(opendotaHeroes({ player: { id: "9" } })).toEqual([]);
    expect(opendotaHeroes({ heroes: [{ heroId: 4 }] })[0]?.win).toBeUndefined();
  });
});
