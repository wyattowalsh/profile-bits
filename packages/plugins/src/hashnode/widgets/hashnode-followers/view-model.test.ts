import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, statViewModel } from "./view-model.js";

describe("hashnode stat view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("renders zero and does not invent a count", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const zero = statViewModel({ followersCount: 0, stars: 0 });
    expect(zero.empty).toBe(false);
    if (!zero.empty) {
      expect(zero.value).toBe(0);
    }
    expect(statViewModel({ posts: [] })).toEqual({
      empty: true,
      title: "No followers data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
