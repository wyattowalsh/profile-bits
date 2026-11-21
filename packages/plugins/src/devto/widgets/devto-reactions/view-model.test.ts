import { describe, expect, it, vi } from "vitest";
import { NO_REACTIONS, reactionsViewModel } from "./view-model.js";

const DUMP = {
  user: { username: "ben", name: "Ben Halpern", extra: true },
  articles: [
    { title: "Hello Dev", reactions: 12 },
    { title: "Zero", reactions: 0 },
    { title: "Plain" },
    { title: "Fourth", reactions: 4 },
  ],
  unexpected: 1,
};

describe("reactionsViewModel", () => {
  it("sums reaction counts, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(reactionsViewModel(DUMP)).toEqual({
      empty: false,
      title: "",
      user: "ben",
      reactions: 16,
    });
    expect(
      reactionsViewModel({
        user: { username: "ben" },
        articles: [{ title: "Zero", reactions: 0 }],
      }),
    ).toEqual({
      empty: false,
      title: "",
      user: "ben",
      reactions: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent reactions when the dump omits them", () => {
    expect(
      reactionsViewModel({
        user: { username: "ben" },
        articles: [{ title: "Plain" }],
      }),
    ).toEqual({
      empty: true,
      title: NO_REACTIONS,
    });
    expect(
      reactionsViewModel({ articles: [{ title: "Hello", reactions: 3 }] }),
    ).toEqual({
      empty: true,
      title: NO_REACTIONS,
    });
  });
});
