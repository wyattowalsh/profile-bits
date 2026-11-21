import { describe, expect, it, vi } from "vitest";
import { NO_PLAYER, playerViewModel } from "./view-model.js";

describe("scoresaber playerViewModel", () => {
  it("reads rank 0 and pp without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      playerViewModel({
        player: { id: "1", name: "Beet", country: "US", pp: 0, rank: 1 },
      }),
    ).toEqual({
      empty: false,
      title: "",
      rank: 1,
      detail: "Beet · US · 0 pp",
    });
    expect(playerViewModel({ player: { id: "2", rank: 0 } })).toEqual({
      empty: false,
      title: "",
      rank: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a rank when the dump omits it", () => {
    expect(playerViewModel({ player: { id: "1", name: "Beet", pp: 10 } })).toEqual(
      { empty: true, title: NO_PLAYER },
    );
    expect(playerViewModel({})).toEqual({ empty: true, title: NO_PLAYER });
  });
});
