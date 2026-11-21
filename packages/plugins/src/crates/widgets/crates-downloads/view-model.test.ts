import { describe, expect, it, vi } from "vitest";
import { downloadsViewModel, NO_DOWNLOADS } from "./view-model.js";

describe("downloadsViewModel", () => {
  it("reads the crate series without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      downloadsViewModel({
        crate: { name: "serde" },
        versions: [{ downloads: 20 }, { downloads: 0 }],
        user: "ignored",
        unexpected: true,
      }),
    ).toEqual({ empty: false, title: "serde", values: [0, 20] });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps a single zero without inventing a series", () => {
    expect(
      downloadsViewModel({
        crate: { name: "serde" },
        versions: [{ downloads: 0 }],
      }),
    ).toEqual({ empty: false, title: "serde", values: [0] });
  });

  it("renders empty copy when version downloads are omitted", () => {
    expect(
      downloadsViewModel({ crate: { name: "serde", downloads: 1 }, extra: 1 }),
    ).toEqual({ empty: true, title: NO_DOWNLOADS });
  });
});
