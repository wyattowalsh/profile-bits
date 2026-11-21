import { describe, expect, it, vi } from "vitest";
import { articlesViewModel, NO_ARTICLES } from "./view-model.js";

describe("articlesViewModel", () => {
  it("keeps up to five titles and a zero reaction count without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const model = articlesViewModel({
      user: { username: "ben" },
      articles: [
        { id: 1, title: "One", reactions: 0, extra: true },
        { id: 2, title: "Two" },
        { title: "   " },
        { title: "Three", reactions: 9 },
        { title: "Four", reactions: 4 },
        { title: "Five", reactions: 5 },
        { title: "Six", reactions: 6 },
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

  it("renders empty copy when articles are missing", () => {
    expect(articlesViewModel({ user: { username: "ben" } })).toEqual({
      empty: true,
      title: NO_ARTICLES,
      items: [],
    });
  });
});
