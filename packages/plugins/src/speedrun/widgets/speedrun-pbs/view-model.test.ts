import { describe, expect, it, vi } from "vitest";
import { NO_PBS, pbsViewModel } from "./view-model.js";

describe("speedrun pbsViewModel", () => {
  it("formats a zero time and keeps an omitted category blank", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      pbsViewModel({
        pbs: [
          { game: "Ocarina", category: "Any%", place: 1, timeSeconds: 65 },
          { game: "Link", timeSeconds: 0 },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      headers: ["Game", "Category", "Time", "Place"],
      rows: [
        ["Ocarina", "Any%", "1:05", "1"],
        ["Link", "", "0:00", ""],
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a personal best when the dump omits them", () => {
    expect(pbsViewModel({ user: { id: "abc", name: "Zelda" } })).toEqual({
      empty: true,
      title: NO_PBS,
    });
    expect(pbsViewModel({ pbs: [] })).toEqual({ empty: true, title: NO_PBS });
  });
});
