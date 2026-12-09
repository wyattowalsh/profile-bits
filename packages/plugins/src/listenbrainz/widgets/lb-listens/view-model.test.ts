import { describe, expect, it, vi } from "vitest";
import { EMPTY_TITLE, sparkViewModel } from "./view-model.js";

describe("listenbrainz spark view model", () => {
  it("names one empty sentence", () => {
    expect(EMPTY_TITLE.includes(" data")).toBe(true);
    expect(
      EMPTY_TITLE.split(".").filter((part) => part.trim() !== ""),
    ).toHaveLength(1);
  });

  it("keeps a zero point and does not invent a series", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const zero = sparkViewModel({ pullCount: 0, listenCount: 0 });
    expect(zero.empty).toBe(false);
    if (!zero.empty) {
      expect(zero.values).toEqual([0]);
    }
    expect(sparkViewModel({ name: "library/nginx" })).toEqual({
      empty: true,
      title: "No listens data",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
