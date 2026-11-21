import { describe, expect, it, vi } from "vitest";
import { NO_SCORES, scoresViewModel } from "./view-model.js";

describe("scoresaber scoresViewModel", () => {
  it("lists songs and keeps pp 0 without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      scoresViewModel({
        scores: [
          { song: "Song", author: "Artist", pp: 0, rank: 1 },
          { song: "Other" },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "Song", meta: "0 pp · #1" },
        { title: "Other" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a score when the dump omits them", () => {
    expect(scoresViewModel({ player: { id: "1", rank: 1 } })).toEqual({
      empty: true,
      title: NO_SCORES,
    });
    expect(scoresViewModel({ scores: [] })).toEqual({
      empty: true,
      title: NO_SCORES,
    });
  });
});
