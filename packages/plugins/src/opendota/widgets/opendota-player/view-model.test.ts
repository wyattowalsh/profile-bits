import { describe, expect, it, vi } from "vitest";
import { NO_PLAYER, playerViewModel } from "./view-model.js";

describe("opendota playerViewModel", () => {
  it("reads rank, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      playerViewModel({
        player: {
          id: "86745912",
          name: "Arteezy",
          rankTier: 80,
          leaderboardRank: 0,
          estimate: 5000,
        },
        heroes: [],
      }),
    ).toEqual({
      empty: false,
      title: "",
      name: "Arteezy",
      stats: [
        { label: "Rank", value: 80 },
        { label: "Leaderboard", value: 0 },
        { label: "MMR", value: 5000 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a rank when the dump omits it", () => {
    expect(playerViewModel({ player: { id: "1", name: "solo" } })).toEqual({
      empty: true,
      title: NO_PLAYER,
    });
    expect(playerViewModel({ heroes: [] })).toEqual({
      empty: true,
      title: NO_PLAYER,
    });
    expect(playerViewModel({ player: { id: "2", rankTier: 11 } })).toEqual({
      empty: false,
      title: "",
      stats: [{ label: "Rank", value: 11 }],
    });
  });
});
