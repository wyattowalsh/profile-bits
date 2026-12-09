import { describe, expect, it, vi } from "vitest";
import { recentGameCount } from "../select-dump.js";
import { NO_RECENT, recentViewModel } from "./view-model.js";

const DUMP = {
  GetRecentlyPlayedGames: {
    response: {
      total_count: 2,
      games: [
        { name: "Alpha", appid: 1, img_icon_url: "aa", playtime_forever: 90 },
        { name: "Beta", appid: 2, img_icon_url: "bb", playtime_forever: 0 },
        { name: "Gamma", appid: 3 },
      ],
      extra: true,
    },
  },
  unexpected: { keep: 1 },
};

describe("recentViewModel", () => {
  it("slices limit in the widget and leaves the dump intact", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = recentViewModel(DUMP, { limit: 1 });
    expect(recentGameCount(DUMP)).toBe(3);
    expect(model).toEqual({
      empty: false,
      title: "",
      games: [
        {
          name: "Alpha",
          iconUrl:
            "https://media.steampowered.com/steamcommunity/public/images/apps/1/aa.jpg",
          hours: 1.5,
        },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy and does not invent a game", () => {
    expect(
      recentViewModel({
        GetRecentlyPlayedGames: { response: { games: [] } },
        extra: 1,
      }),
    ).toEqual({ empty: true, title: NO_RECENT, games: [] });
  });
});
