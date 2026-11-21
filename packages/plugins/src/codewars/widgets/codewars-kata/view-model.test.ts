import { describe, expect, it, vi } from "vitest";
import { kataViewModel, NO_KATA } from "./view-model.js";

describe("kataViewModel", () => {
  it("reads the overall rating and language list without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      kataViewModel({
        ranks: {
          overall: { rank: -3, name: "3 kyu" },
          languages: {
            javascript: { name: "3 kyu", score: 1819 },
          },
        },
        unexpected: true,
      }),
    ).toEqual({
      empty: false,
      title: "",
      rating: 3,
      items: [{ title: "javascript", meta: "3 kyu" }],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps an 8 kyu rating of 0", () => {
    expect(
      kataViewModel({
        ranks: { overall: { rank: -8, name: "8 kyu" } },
      }),
    ).toEqual({
      empty: false,
      title: "",
      rating: 0,
      items: [],
    });
  });

  it("renders empty copy when ranks are omitted", () => {
    expect(kataViewModel({ honor: 10, extra: 1 })).toEqual({
      empty: true,
      title: NO_KATA,
    });
  });
});
