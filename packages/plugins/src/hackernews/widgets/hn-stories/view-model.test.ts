import { describe, expect, it, vi } from "vitest";
import { NO_STORIES, storiesViewModel } from "./view-model.js";

describe("storiesViewModel", () => {
  it("keeps up to five titles and a zero score without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = storiesViewModel({
      user: { id: "pg", karma: 1 },
      stories: [
        { id: 1, title: "One", score: 0, extra: true },
        { id: 2, title: "Two" },
        { title: "   " },
        { title: "Three", score: 9 },
        { title: "Four", score: 4 },
        { title: "Five", score: 5 },
        { title: "Six", score: 6 },
      ],
      unexpected: 1,
    });
    expect(model).toEqual({
      empty: false,
      title: "",
      items: [
        { title: "One", meta: "0" },
        { title: "Two" },
        { title: "Three", meta: "9" },
        { title: "Four", meta: "4" },
        { title: "Five", meta: "5" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders empty copy when stories are missing", () => {
    expect(storiesViewModel({ user: { id: "pg", karma: 1 } })).toEqual({
      empty: true,
      title: NO_STORIES,
      items: [],
    });
  });
});
