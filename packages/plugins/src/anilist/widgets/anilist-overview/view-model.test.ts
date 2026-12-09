import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, pieViewModel } from "./view-model.js";

describe("anilist pie view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("keeps a zero slice and does not invent parts", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      pieViewModel({ parts: [{ label: "Anime Completed · 0", value: 0 }] }),
    ).toEqual({
      empty: false,
      title: "",
      parts: [{ label: "Anime Completed · 0", value: 0 }],
    });
    expect(pieViewModel({ name: "ada", activity: [] })).toEqual({
      empty: true,
      title: "No overview data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
