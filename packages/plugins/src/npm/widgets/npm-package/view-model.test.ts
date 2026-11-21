import { describe, expect, it, vi } from "vitest";
import { NO_PACKAGE, packageViewModel } from "./view-model.js";

describe("packageViewModel", () => {
  it("reads latest and license without fetching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(
      packageViewModel({
        registry: {
          name: "react",
          license: "MIT",
          description: "UI",
          "dist-tags": { latest: "19.0.0" },
          extra: 1,
        },
      }),
    ).toEqual({
      empty: false,
      title: "react",
      version: "19.0.0",
      license: "MIT",
      description: "UI",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not invent a version or license", () => {
    expect(
      packageViewModel({
        registry: { name: "react", unexpected: true },
      }),
    ).toEqual({ empty: false, title: "react" });
    expect(packageViewModel({ registry: { license: "MIT" } })).toEqual({
      empty: true,
      title: NO_PACKAGE,
    });
  });
});
