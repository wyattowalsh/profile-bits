import { describe, expect, it, vi } from "vitest";
import { honorViewModel, NO_HONOR } from "./view-model.js";

describe("honorViewModel", () => {
  it("reads honor and the overall ring without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      honorViewModel({
        honor: 544,
        ranks: { overall: { rank: -3, name: "3 kyu" } },
        unexpected: true,
      }),
    ).toEqual({ empty: false, title: "", honor: 544, ring: 33 });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("renders honor 0 without inventing a ring", () => {
    expect(honorViewModel({ honor: 0 })).toEqual({
      empty: false,
      title: "",
      honor: 0,
    });
  });

  it("renders empty copy when honor is omitted", () => {
    expect(honorViewModel({ username: "some_user", extra: 1 })).toEqual({
      empty: true,
      title: NO_HONOR,
    });
  });
});
