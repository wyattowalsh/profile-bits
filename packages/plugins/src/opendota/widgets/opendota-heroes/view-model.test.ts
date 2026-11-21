import { describe, expect, it, vi } from "vitest";
import { heroesViewModel, NO_HEROES } from "./view-model.js";

describe("opendota heroesViewModel", () => {
  it("sorts by games and keeps a zero win without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      heroesViewModel({
        player: { id: "1" },
        heroes: [
          { heroId: 2, name: "Axe", games: 3 },
          { heroId: 1, name: "Anti-Mage", games: 10, win: 0 },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      headers: ["Hero", "Games", "Wins"],
      rows: [
        ["Anti-Mage", "10", "0"],
        ["Axe", "3", ""],
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a hero row when the dump omits heroes", () => {
    expect(heroesViewModel({ player: { id: "1" } })).toEqual({
      empty: true,
      title: NO_HEROES,
    });
    expect(heroesViewModel({ heroes: [] })).toEqual({
      empty: true,
      title: NO_HEROES,
    });
    expect(heroesViewModel({ heroes: [{ heroId: 7 }] })).toEqual({
      empty: false,
      title: "",
      headers: ["Hero", "Games", "Wins"],
      rows: [["7", "", ""]],
    });
  });
});
