import { describe, expect, it, vi } from "vitest";
import { artistsViewModel, NO_ARTISTS } from "./view-model.js";

describe("artistsViewModel", () => {
  it("reads present values, including zero, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      artistsViewModel({ artists: [{ name: "Radiohead", playcount: 0 }] })
        .empty,
    ).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero when the field is omitted", () => {
    expect(artistsViewModel({}).empty).toBe(true);
    expect(artistsViewModel({}).title).toBe(NO_ARTISTS);
  });
});
