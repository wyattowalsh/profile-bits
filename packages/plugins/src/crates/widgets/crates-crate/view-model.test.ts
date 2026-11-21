import { describe, expect, it, vi } from "vitest";
import { crateViewModel, NO_CRATE } from "./view-model.js";

describe("crateViewModel", () => {
  it("reads crate stats without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      crateViewModel({
        crate: {
          name: "serde",
          downloads: 200,
          recent_downloads: 0,
          newest_version: "1.0.1",
          description: "Serialization framework",
        },
        user: "ignored",
        unexpected: true,
      }),
    ).toEqual({
      empty: false,
      title: "serde",
      description: "Serialization framework",
      stats: [
        { label: "Downloads", value: 200 },
        { label: "Recent", value: 0 },
        { label: "Version", value: "1.0.1" },
      ],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("keeps downloads 0 and does not invent a description", () => {
    expect(crateViewModel({ crate: { name: "serde", downloads: 0 } })).toEqual({
      empty: false,
      title: "serde",
      stats: [{ label: "Downloads", value: 0 }],
    });
  });

  it("renders empty copy when the crate name is omitted", () => {
    expect(crateViewModel({ user: "serde", extra: 1 })).toEqual({
      empty: true,
      title: NO_CRATE,
    });
  });
});
