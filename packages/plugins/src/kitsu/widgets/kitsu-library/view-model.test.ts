import { describe, expect, it, vi } from "vitest";
import { libraryViewModel, NO_LIBRARY } from "./view-model.js";

describe("kitsu libraryViewModel", () => {
  it("counts present statuses and skips absent ones without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      libraryViewModel({
        entries: [
          { status: "completed" },
          { status: "completed" },
          { status: "current" },
        ],
      }),
    ).toEqual({
      empty: false,
      title: "",
      parts: [
        { label: "Current", value: 1 },
        { label: "Completed", value: 2 },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero slice when the library is empty", () => {
    expect(libraryViewModel({ user: { id: "9", name: "josh" } })).toEqual({
      empty: true,
      title: NO_LIBRARY,
    });
    expect(libraryViewModel({ entries: [] })).toEqual({
      empty: true,
      title: NO_LIBRARY,
    });
  });
});
