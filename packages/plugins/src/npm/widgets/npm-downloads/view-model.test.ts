import { describe, expect, it, vi } from "vitest";
import { downloadsViewModel, NO_DOWNLOADS } from "./view-model.js";

describe("downloadsViewModel", () => {
  it("sums the series, including a zero day, without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      downloadsViewModel({
        downloads: {
          downloads: [
            { day: "2026-10-01", downloads: 2 },
            { day: "2026-10-02", downloads: 0 },
          ],
        },
        unexpected: 1,
      }),
    ).toEqual({ empty: false, title: "", total: 2, values: [2, 0] });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a zero series when downloads are missing", () => {
    expect(
      downloadsViewModel({ downloads: { downloads: [] }, extra: 1 }),
    ).toEqual({
      empty: true,
      title: NO_DOWNLOADS,
      total: 0,
      values: [],
    });
  });
});
