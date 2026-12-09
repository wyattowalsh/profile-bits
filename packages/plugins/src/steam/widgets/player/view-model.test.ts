import { describe, expect, it, vi } from "vitest";
import { NO_PLAYER, playerViewModel } from "./view-model.js";

const DUMP = {
  GetPlayerSummaries: {
    response: {
      players: [
        {
          personaname: "Octo",
          avatarfull: "https://img.example/a.jpg",
          extra: true,
        },
      ],
    },
  },
  unexpected: { keep: 1 },
};

describe("playerViewModel", () => {
  it("reads the persona and avatar without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = playerViewModel(DUMP);
    expect(model).toEqual({
      empty: false,
      title: "Octo",
      avatarUrl: "https://img.example/a.jpg",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("omits a blank avatar url", () => {
    expect(
      playerViewModel({
        GetPlayerSummaries: {
          response: { players: [{ personaname: "Octo", avatarfull: "" }] },
        },
      }),
    ).toEqual({ empty: false, title: "Octo" });
  });

  it("renders empty copy when the player list is empty", () => {
    expect(
      playerViewModel({
        GetPlayerSummaries: { response: { players: [] } },
        extra: 1,
      }),
    ).toEqual({ empty: true, title: NO_PLAYER });
  });
});
